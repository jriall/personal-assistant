import { ConflictException, Injectable } from '@nestjs/common';
import { hasChanges } from '../events/event.js';
import { EventsService } from '../events/events.service.js';
import type {
  Prisma,
  RecurringTask,
  Task,
} from '../generated/prisma/client.js';
import { lockItem } from '../prisma/lock-item.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  taskArchivedEvent,
  taskCreatedEvent,
  taskRestoredEvent,
  taskUpdatedEvent,
} from '../tasks/task-events.js';
import type { Recurrence } from '../tasks/task.dto.js';
import { fromDatabaseDate, toDatabaseDate } from '../dates/database-date.js';
import { toSchedule } from './schedule.dto.js';
import { isCloseToLast, nextDate, type Finished } from './schedule.js';

/** A task that belongs to a recurring task. */
export type Occurrence = Task & { occurrence: number; scheduledOn: Date };

const isOccurrence = (task: Task): task is Occurrence =>
  task.occurrence !== null && task.scheduledOn !== null;

const RETRY = Symbol('retry');

/**
 * Keeps exactly one occurrence of each recurring task open. Both tasks and
 * recurring tasks use this, so that neither depends on the other. Everything
 * that takes a transaction expects `changeTask` or its caller to have locked
 * the recurring task, always before any of its tasks, to avoid deadlocks.
 */
@Injectable()
export class OccurrencesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventsService,
  ) {}

  /**
   * Runs a change to a task in a transaction, once other changes to it and to
   * its recurring task have finished. Gives the recurring task, if it has one.
   */
  async changeTask<Result>(
    userId: string,
    id: string,
    change: (
      db: Prisma.TransactionClient,
      recurring: RecurringTask | null,
    ) => Promise<Result>,
  ): Promise<Result> {
    for (;;) {
      const result = await this.prisma.$transaction(async (db) => {
        const recurringTaskId = await findRecurringTaskId(db, userId, id);
        const recurring =
          recurringTaskId && (await this.lock(db, userId, recurringTaskId));
        await lockItem(db, userId, 'task', id);
        // It can be made recurring just before it is locked, which happens at
        // most once. Locking the other one now would be in the wrong order.
        const isStale =
          (await findRecurringTaskId(db, userId, id)) !== recurringTaskId;
        return isStale ? RETRY : change(db, recurring || null);
      });
      if (result !== RETRY) return result;
    }
  }

  /** Makes changes to a recurring task and its occurrences take turns. */
  async lock(
    db: Prisma.TransactionClient,
    userId: string,
    id: string,
  ): Promise<RecurringTask | null> {
    await lockItem(db, userId, 'recurring_task', id);
    return db.recurringTask.findUnique({ where: { id, userId } });
  }

  /** The last one to be finished, if any has been. */
  async findLast(
    db: Prisma.TransactionClient,
    { id, userId }: RecurringTask,
  ): Promise<Occurrence | null> {
    const task = await db.task.findFirst({
      where: { userId, recurringTaskId: id, completedAt: { not: null } },
      orderBy: { occurrence: 'desc' },
    });
    return task && isOccurrence(task) ? task : null;
  }

  /** Every one that is not finished, including hidden ones, in order. */
  async findUnfinished(
    db: Prisma.TransactionClient,
    { id, userId }: RecurringTask,
  ): Promise<Occurrence[]> {
    const tasks = await db.task.findMany({
      where: { userId, recurringTaskId: id, completedAt: null },
      orderBy: { occurrence: 'asc' },
    });
    return tasks.filter(isOccurrence);
  }

  /**
   * Shows the next occurrence if none is open, or creates it. Without dates, it
   * gets the one that the schedule gives. Does nothing while the recurring task
   * is paused or stopped.
   */
  async showNext(
    db: Prisma.TransactionClient,
    recurring: RecurringTask,
    dates?: { scheduledOn: string; dueDate: string },
  ): Promise<void> {
    if (recurring.pausedAt || recurring.archivedAt) return;
    const [current] = await this.findUnfinished(db, recurring);
    if (current && !current.withdrawnAt) return;
    const last = await this.findLast(db, recurring);
    const schedule = toSchedule(recurring);
    const date = last
      ? nextDate(schedule, toFinished(last))
      : schedule.startsOn;
    const scheduledOn = toDatabaseDate(dates?.scheduledOn ?? date);
    const dueDate = toDatabaseDate(dates?.dueDate ?? date);
    if (current) {
      await this.update(db, current, {
        withdrawnAt: null,
        scheduledOn,
        // One that had its date removed keeps that, unless the user chose one.
        dueDate: current.dueDate || dates ? dueDate : null,
      });
      return;
    }
    await this.create(db, recurring, {
      occurrence: (last?.occurrence ?? 0) + 1,
      scheduledOn,
      dueDate,
    });
  }

  async create(
    db: Prisma.TransactionClient,
    recurring: RecurringTask,
    fields: { occurrence: number; scheduledOn: Date; dueDate: Date },
  ): Promise<void> {
    const { id, userId, title, description, priority } = recurring;
    // The project or area may have been archived since, which must not stop the
    // user from finishing the one before.
    const { projectId, areaId } = recurring;
    const task = await db.task.create({
      data: {
        userId,
        title,
        description,
        priority,
        projectId,
        areaId,
        action: 'scheduled',
        recurringTaskId: id,
        ...fields,
      },
    });
    await this.events.record(db, userId, taskCreatedEvent(task));
  }

  /** Saves a change to an occurrence, unless it changes nothing. */
  async update(
    db: Prisma.TransactionClient,
    before: Task,
    data: Prisma.TaskUncheckedUpdateInput,
  ): Promise<Task> {
    const { id, userId } = before;
    const after = await db.task.update({ where: { id, userId }, data });
    const event = taskUpdatedEvent(before, after);
    if (hasChanges(event)) await this.events.record(db, userId, event);
    return after;
  }

  /** Hides the open one, if there is one. */
  async hideOpen(
    db: Prisma.TransactionClient,
    recurring: RecurringTask,
  ): Promise<void> {
    const open = (await this.findUnfinished(db, recurring)).find(isOpen);
    if (open) await this.update(db, open, { withdrawnAt: new Date() });
  }

  /**
   * Works out the date of the next one again, after the day that an occurrence
   * was finished has been corrected. Only the last of them affects it.
   */
  async moveNext(
    db: Prisma.TransactionClient,
    recurring: RecurringTask,
    correctedId: string,
  ): Promise<void> {
    const last = await this.findLast(db, recurring);
    const [current] = await this.findUnfinished(db, recurring);
    if (!current || last?.id !== correctedId) return;
    const date = nextDate(toSchedule(recurring), toFinished(last));
    const scheduledOn = toDatabaseDate(date);
    await this.update(db, current, {
      scheduledOn,
      dueDate: isSnoozed(current) ? undefined : scheduledOn,
    });
  }

  /**
   * Archives an open occurrence, which skips it. Both times are the same, so
   * that `restore` can tell that archiving is what finished it.
   */
  async skipAndArchive(
    db: Prisma.TransactionClient,
    recurring: RecurringTask,
    id: string,
    today: string,
  ): Promise<void> {
    const { userId } = recurring;
    const now = new Date();
    const open = await db.task.findUniqueOrThrow({ where: { id, userId } });
    await this.update(db, open, {
      status: 'not_doing',
      completedAt: now,
      finishedOn: toDatabaseDate(today),
    });
    const archived = await db.task.update({
      where: { id, userId },
      data: { archivedAt: now },
    });
    await this.events.record(db, userId, taskArchivedEvent(archived));
    await this.showNext(db, recurring);
  }

  /**
   * Takes an occurrence out of the archive. If archiving is what finished it,
   * this also opens it again, unless something is in the way.
   */
  async restore(
    db: Prisma.TransactionClient,
    recurring: RecurringTask,
    id: string,
  ): Promise<void> {
    const { userId } = recurring;
    const before = await db.task.findUniqueOrThrow({ where: { id, userId } });
    const task = await this.unarchive(db, before);
    const wasSkipped =
      before.status === 'not_doing' &&
      before.completedAt?.getTime() === before.archivedAt?.getTime();
    if (!wasSkipped || (await this.whyNotReopen(db, recurring, task))) return;
    await this.hideOpen(db, recurring);
    await this.update(db, task, {
      status: 'not_started',
      completedAt: null,
      finishedOn: null,
    });
  }

  /**
   * Makes room to open a finished occurrence again, by hiding the next one.
   * Also takes it out of the archive, so that the open one is never out of
   * sight. Throws if it cannot be opened.
   */
  async prepareToReopen(
    db: Prisma.TransactionClient,
    recurring: RecurringTask,
    id: string,
  ): Promise<void> {
    const { userId } = recurring;
    const task = await db.task.findUniqueOrThrow({ where: { id, userId } });
    const reason = await this.whyNotReopen(db, recurring, task);
    if (reason) throw new ConflictException(reason);
    if (task.archivedAt) await this.unarchive(db, task);
    await this.hideOpen(db, recurring);
  }

  private async whyNotReopen(
    db: Prisma.TransactionClient,
    recurring: RecurringTask,
    { id }: Task,
  ): Promise<string | null> {
    const last = await this.findLast(db, recurring);
    if (last?.id !== id) {
      return 'This cannot be reopened, because a later one is finished';
    }
    if (recurring.pausedAt) {
      return 'This cannot be reopened while the recurring task is paused';
    }
    const isNextOpen = (await this.findUnfinished(db, recurring)).some(isOpen);
    return recurring.archivedAt && isNextOpen
      ? 'This cannot be reopened, because it has stopped repeating and its last task is open'
      : null;
  }

  private async unarchive(db: Prisma.TransactionClient, before: Task) {
    const { id, userId } = before;
    const after = await db.task.update({
      where: { id, userId },
      data: { archivedAt: null },
    });
    await this.events.record(db, userId, taskRestoredEvent(before, after));
    return after;
  }

  /** What to say about each of these tasks that is an occurrence, by its ID. */
  async describe(
    db: Prisma.TransactionClient,
    userId: string,
    tasks: { id: string; recurringTaskId: string | null }[],
  ): Promise<Map<string, Recurrence>> {
    const ids = tasks
      .filter(({ recurringTaskId }) => recurringTaskId)
      .map(({ id }) => id);
    if (!ids.length) return new Map();
    const rows = await db.$queryRaw<DescribedRow[]>`
      SELECT
        t.id, t.recurring_task_id AS "recurringTaskId", t.occurrence,
        t.scheduled_on AS "scheduledOn", t.due_date AS "dueDate",
        t.completed_at AS "completedAt",
        r.repeat_from AS "repeatFrom", r.repeat_every AS "repeatEvery",
        r.repeat_unit AS "repeatUnit", r.starts_on AS "startsOn",
        (
          SELECT max(d.finished_on) FROM tasks d
          WHERE d.recurring_task_id = r.id AND d.occurrence < t.occurrence
            AND d.status = 'done'
        ) AS "lastDoneOn",
        l.status AS "lastStatus", l.scheduled_on AS "lastScheduledOn",
        l.due_date AS "lastDueDate", l.finished_on AS "lastFinishedOn"
      FROM tasks t
      JOIN recurring_tasks r ON r.id = t.recurring_task_id
      LEFT JOIN tasks l
        ON l.recurring_task_id = r.id AND l.occurrence = t.occurrence - 1
      WHERE t.user_id = ${userId}::uuid AND t.id = ANY(${ids}::uuid[])`;
    return new Map(rows.map((row) => [row.id, toRecurrence(row)]));
  }
}

type DescribedRow = Pick<
  Occurrence,
  'id' | 'occurrence' | 'scheduledOn' | 'dueDate' | 'completedAt'
> &
  Pick<
    RecurringTask,
    'repeatFrom' | 'repeatEvery' | 'repeatUnit' | 'startsOn'
  > & {
    recurringTaskId: string;
    lastDoneOn: Date | null;
    // The one before, if there is one.
    lastStatus: Task['status'] | null;
    lastScheduledOn: Date | null;
    lastDueDate: Date | null;
    lastFinishedOn: Date | null;
  };

function toRecurrence(row: DescribedRow): Recurrence {
  const schedule = toSchedule(row);
  const last =
    row.lastScheduledOn &&
    toFinished({
      status: row.lastStatus,
      scheduledOn: row.lastScheduledOn,
      dueDate: row.lastDueDate,
      finishedOn: row.lastFinishedOn,
    });
  return {
    recurringTaskId: row.recurringTaskId,
    occurrence: row.occurrence,
    scheduledOn: fromDatabaseDate(row.scheduledOn),
    schedule,
    lastDoneOn: row.lastDoneOn && fromDatabaseDate(row.lastDoneOn),
    isCloseToLast:
      !row.completedAt && isCloseToLast(schedule, last, toUnfinished(row)),
  };
}

type Dates = Pick<Occurrence, 'scheduledOn' | 'dueDate'>;

export const toUnfinished = ({ scheduledOn, dueDate }: Dates) => ({
  scheduledOn: fromDatabaseDate(scheduledOn),
  dueDate: dueDate && fromDatabaseDate(dueDate),
});

/** The database makes sure that a finished occurrence has the day. */
export const toFinished = (
  task: Dates & { status: Task['status'] | null; finishedOn: Date | null },
): Finished => ({
  ...toUnfinished(task),
  finishedOn: fromDatabaseDate(task.finishedOn ?? task.scheduledOn),
  isDone: task.status === 'done',
});

export const isOpen = ({ completedAt, withdrawnAt }: Task) =>
  !completedAt && !withdrawnAt;

/** Whether the user has moved it, or taken its date away. */
const isSnoozed = ({ dueDate, scheduledOn }: Dates) =>
  dueDate?.getTime() !== scheduledOn.getTime();

async function findRecurringTaskId(
  db: Prisma.TransactionClient,
  userId: string,
  id: string,
) {
  const task = await db.task.findUnique({
    where: { id, userId },
    select: { recurringTaskId: true },
  });
  return task?.recurringTaskId ?? null;
}
