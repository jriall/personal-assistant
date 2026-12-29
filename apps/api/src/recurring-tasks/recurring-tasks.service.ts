import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ValidationException } from '../errors/validation.js';
import { hasChanges } from '../events/event.js';
import { EventsService } from '../events/events.service.js';
import { Prisma } from '../generated/prisma/client.js';
import type {
  RecurringTask as RecurringTaskRow,
  Task,
} from '../generated/prisma/client.js';
import { lockItem } from '../prisma/lock-item.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { PlaceService } from '../projects/place.service.js';
import { fromDatabaseDate, toDatabaseDate } from '../validation/date.js';
import { itemViewSql } from '../validation/list.js';
import { findPage, pageSql, toTotal } from '../validation/paging.js';
import { today } from '../validation/today.js';
import {
  isOpen,
  OccurrencesService,
  toFinished,
  toUnfinished,
  type Occurrence,
} from './occurrences.service.js';
import {
  recurringTaskArchivedEvent,
  recurringTaskCreatedEvent,
  recurringTaskPausedEvent,
  recurringTaskRestoredEvent,
  recurringTaskResumedEvent,
  recurringTaskUpdatedEvent,
} from './recurring-task-events.js';
import type {
  ArchiveRecurringTask,
  CreateRecurringTask,
  ListRecurringTasks,
  PreviewDates,
  RecurringDates,
  RecurringTask,
  RecurringTaskList,
  StartRecurringTask,
  UpdateRecurringTask,
  UpdateSchedule,
} from './recurring-task.dto.js';
import { toSchedule } from './schedule.dto.js';
import {
  dateAfterChange,
  datesFrom,
  isCloseToLast,
  isSameSchedule,
  nextDate,
  scheduledOnFor,
  suggestedDate,
  type Schedule,
} from './schedule.js';

const PREVIEW_COUNT = 3;

const toColumns = ({ repeatFrom, every, unit, startsOn }: Schedule) => ({
  repeatFrom,
  repeatEvery: every,
  repeatUnit: unit,
  startsOn: toDatabaseDate(startsOn),
});

/** Every method is limited to one user's recurring tasks. */
@Injectable()
export class RecurringTasksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventsService,
    private readonly places: PlaceService,
    private readonly occurrences: OccurrencesService,
  ) {}

  /** Creates one and its first task, or returns what an earlier attempt did. */
  async create(
    userId: string,
    timeZone: string,
    input: CreateRecurringTask,
  ): Promise<RecurringTask> {
    try {
      await this.prisma.$transaction((db) =>
        input.taskId
          ? this.convert(db, userId, input, input.taskId)
          : this.createNew(db, userId, input),
      );
    } catch (error) {
      if (!isDuplicate(error)) throw error;
    }
    // IDs are shared, so it may be another user's. This does not say whose.
    const [created] = await this.find(this.prisma, userId, timeZone, input.id);
    if (!created) throw new ConflictException('This ID is already used');
    return created;
  }

  private async createNew(
    db: Prisma.TransactionClient,
    userId: string,
    {
      id,
      title,
      description,
      priority,
      schedule,
      ...place
    }: CreateRecurringTask,
  ) {
    if (await db.recurringTask.findUnique({ where: { id } })) return;
    if (!title) throw invalid('title', 'A title is needed without a task');
    const nowhere = { projectId: null, areaId: null };
    const recurring = await db.recurringTask.create({
      data: {
        id,
        userId,
        title,
        description,
        priority,
        ...(await this.places.change(db, userId, 'task', nowhere, place)),
        ...toColumns(schedule),
      },
    });
    await this.events.record(db, userId, recurringTaskCreatedEvent(recurring));
    const date = toDatabaseDate(schedule.startsOn);
    await this.occurrences.create(db, recurring, {
      occurrence: 1,
      scheduledOn: date,
      dueDate: date,
    });
  }

  /** Makes a task the first occurrence of a new recurring task. */
  private async convert(
    db: Prisma.TransactionClient,
    userId: string,
    { id, schedule, ...input }: CreateRecurringTask,
    taskId: string,
  ) {
    const extra = (
      ['title', 'description', 'priority', 'projectId', 'areaId'] as const
    ).find((field) => input[field] !== undefined);
    if (extra) throw invalid(extra, 'This comes from the task');
    // Nothing else can have locked the recurring task, as it does not exist yet.
    await lockItem(db, userId, 'task', taskId);
    // Only now, so that two of the same request take turns.
    if (await db.recurringTask.findUnique({ where: { id } })) return;
    const task = await db.task.findUnique({
      where: { id: taskId, userId, withdrawnAt: null },
    });
    const problem = whyNotConvert(task);
    if (!task || problem) throw invalid('taskId', problem ?? 'Task not found');
    const { title, description, priority, projectId, areaId } = task;
    const recurring = await db.recurringTask.create({
      data: {
        id,
        userId,
        title,
        description,
        priority,
        projectId,
        areaId,
        ...toColumns(schedule),
      },
    });
    await this.events.record(db, userId, recurringTaskCreatedEvent(recurring));
    const date = toDatabaseDate(schedule.startsOn);
    await this.occurrences.update(db, task, {
      recurringTaskId: id,
      occurrence: 1,
      scheduledOn: date,
      dueDate: date,
      // Where it appears once it is due. Waiting says more than that would.
      action: task.action === 'waiting' ? 'waiting' : 'scheduled',
    });
  }

  /** The next due first, and including stopped ones unless given a view. */
  async list(
    userId: string,
    timeZone: string,
    { view, ...paging }: ListRecurringTasks,
  ): Promise<RecurringTaskList> {
    const where = Prisma.sql`
      r.user_id = ${userId}::uuid
      AND ${itemViewSql(Prisma.sql`r.archived_at`, view)}`;
    const { items, total } = await findPage(
      paging,
      this.prisma.$queryRaw<ReadRow[]>`
        ${readSql} WHERE ${where} ${orderSql} ${pageSql(paging)}`,
      async () =>
        toTotal(
          await this.prisma.$queryRaw`
          SELECT count(*)::int AS total FROM recurring_tasks r WHERE ${where}`,
        ),
    );
    const currentDate = today(timeZone);
    return {
      items: items.map((row) => toRecurringTask(row, currentDate)),
      total,
    };
  }

  /** Also returns one that has stopped. */
  get(userId: string, timeZone: string, id: string): Promise<RecurringTask> {
    return this.read(this.prisma, userId, timeZone, id);
  }

  update(
    userId: string,
    timeZone: string,
    id: string,
    { schedule: scheduleChanges = {}, ...input }: UpdateRecurringTask,
  ): Promise<RecurringTask> {
    return this.change(userId, timeZone, id, async (db, before) => {
      const { title, description, priority } = input;
      const unfinished = await this.occurrences.findUnfinished(db, before);
      const [current] = unfinished;
      const { schedule, date } = changeSchedule(
        before,
        scheduleChanges,
        await this.occurrences.findLast(db, before),
        current,
        today(timeZone),
      );
      const after = await db.recurringTask.update({
        where: { id, userId },
        data: {
          title,
          description,
          priority,
          ...(await this.places.change(db, userId, 'task', before, input)),
          ...toColumns(schedule),
        },
      });
      const event = recurringTaskUpdatedEvent(before, after);
      if (!hasChanges(event)) return;
      await this.events.record(db, userId, event);
      for (const task of unfinished) {
        const scheduledOn =
          date && task === current ? toDatabaseDate(date) : undefined;
        await this.occurrences.update(db, task, {
          ...changesToCopy(task, before, after),
          scheduledOn,
          // One that had its date removed keeps it that way.
          dueDate: task.dueDate ? scheduledOn : undefined,
        });
      }
      if (date) await this.occurrences.showNext(db, after);
    });
  }

  pause(userId: string, timeZone: string, id: string): Promise<RecurringTask> {
    return this.change(userId, timeZone, id, async (db, before) => {
      checkNotStopped(before);
      // Doing any of these twice, such as on a retry, changes nothing.
      if (before.pausedAt) return;
      const after = await db.recurringTask.update({
        where: { id, userId },
        data: { pausedAt: new Date() },
      });
      await this.events.record(db, userId, recurringTaskPausedEvent(after));
      await this.occurrences.hideOpen(db, after);
    });
  }

  resume(
    userId: string,
    timeZone: string,
    id: string,
    { dueDate }: StartRecurringTask = {},
  ): Promise<RecurringTask> {
    return this.change(userId, timeZone, id, async (db, before) => {
      checkNotStopped(before);
      if (!before.pausedAt) return;
      const after = await db.recurringTask.update({
        where: { id, userId },
        data: { pausedAt: null },
      });
      const event = recurringTaskResumedEvent(before, after);
      await this.events.record(db, userId, event);
      await this.startAgain(db, after, timeZone, dueDate);
    });
  }

  /** Stops it, so that nothing follows the open task. */
  archive(
    userId: string,
    timeZone: string,
    id: string,
    { archiveCurrent }: ArchiveRecurringTask = {},
  ): Promise<RecurringTask> {
    return this.change(userId, timeZone, id, async (db, before) => {
      if (before.archivedAt) return;
      const after = await db.recurringTask.update({
        where: { id, userId },
        data: { archivedAt: new Date() },
      });
      await this.events.record(db, userId, recurringTaskArchivedEvent(after));
      if (!archiveCurrent) return;
      const open = (await this.occurrences.findUnfinished(db, after)).find(
        isOpen,
      );
      if (!open) return;
      const currentDate = today(timeZone);
      await this.occurrences.skipAndArchive(db, after, open.id, currentDate);
    });
  }

  /** Keeps a task that is still open. One that was paused is still paused. */
  restore(
    userId: string,
    timeZone: string,
    id: string,
    { dueDate }: StartRecurringTask = {},
  ): Promise<RecurringTask> {
    return this.change(userId, timeZone, id, async (db, before) => {
      if (!before.archivedAt) return;
      const after = await db.recurringTask.update({
        where: { id, userId },
        data: { archivedAt: null },
      });
      const event = recurringTaskRestoredEvent(before, after);
      await this.events.record(db, userId, event);
      await this.startAgain(db, after, timeZone, dueDate);
    });
  }

  /** The next dates of a new schedule, or of a change to an existing one. */
  async previewDates(
    userId: string,
    timeZone: string,
    { recurringTaskId, ...changes }: PreviewDates,
  ): Promise<RecurringDates> {
    if (!recurringTaskId) {
      const schedule = checkWhole(changes);
      const dates = datesFrom(schedule, schedule.startsOn, PREVIEW_COUNT);
      return { dates };
    }
    const recurring = await this.prisma.recurringTask.findUnique({
      where: { id: recurringTaskId, userId },
    });
    if (!recurring) throw notFound();
    const last = await this.occurrences.findLast(this.prisma, recurring);
    const [current] = await this.occurrences.findUnfinished(
      this.prisma,
      recurring,
    );
    const currentDate = today(timeZone);
    const { schedule, date } = changeSchedule(
      recurring,
      changes,
      last,
      current,
      currentDate,
    );
    const own = current?.dueDate ?? current?.scheduledOn;
    const first =
      date ??
      (own
        ? fromDatabaseDate(own)
        : suggestDate(schedule, last, undefined, currentDate));
    return { dates: datesFrom(schedule, first, PREVIEW_COUNT) };
  }

  /** Opens a task on the chosen or suggested date, if none is open. */
  private async startAgain(
    db: Prisma.TransactionClient,
    recurring: RecurringTaskRow,
    timeZone: string,
    chosen: string | undefined,
  ) {
    const schedule = toSchedule(recurring);
    const last = await this.occurrences.findLast(db, recurring);
    const [current] = await this.occurrences.findUnfinished(db, recurring);
    const dueDate =
      chosen ?? suggestDate(schedule, last, current, today(timeZone));
    await this.occurrences.showNext(db, recurring, {
      dueDate,
      scheduledOn: scheduledOnFor(schedule, last && toFinished(last), dueDate),
    });
  }

  /** Locks a recurring task, changes it, and returns what it has become. */
  private change(
    userId: string,
    timeZone: string,
    id: string,
    run: (
      db: Prisma.TransactionClient,
      before: RecurringTaskRow,
    ) => Promise<void>,
  ): Promise<RecurringTask> {
    return this.prisma.$transaction(async (db) => {
      const before = await this.occurrences.lock(db, userId, id);
      if (!before) throw notFound();
      await run(db, before);
      return this.read(db, userId, timeZone, id);
    });
  }

  private async read(
    db: Prisma.TransactionClient,
    userId: string,
    timeZone: string,
    id: string,
  ): Promise<RecurringTask> {
    const [recurring] = await this.find(db, userId, timeZone, id);
    if (!recurring) throw notFound();
    return recurring;
  }

  private async find(
    db: Prisma.TransactionClient,
    userId: string,
    timeZone: string,
    id: string,
  ): Promise<RecurringTask[]> {
    const rows = await db.$queryRaw<ReadRow[]>`
      ${readSql} WHERE r.id = ${id}::uuid AND r.user_id = ${userId}::uuid`;
    return rows.map((row) => toRecurringTask(row, today(timeZone)));
  }
}

/**
 * Each recurring task with its current occurrence, as c, which can be hidden,
 * and the last that was finished, as l.
 */
const readSql = Prisma.sql`
  SELECT
    r.id, r.title, r.description, r.priority, r.project_id AS "projectId",
    CASE WHEN r.project_id IS NULL THEN r.area_id ELSE p.area_id END
      AS "areaId",
    r.repeat_from AS "repeatFrom", r.repeat_every AS "repeatEvery",
    r.repeat_unit AS "repeatUnit", r.starts_on AS "startsOn",
    r.paused_at AS "pausedAt", r.archived_at AS "archivedAt",
    r.created_at AS "createdAt", r.updated_at AS "updatedAt",
    c.id AS "currentId", c.action AS "currentAction",
    c.due_date AS "currentDueDate", c.scheduled_on AS "currentScheduledOn",
    c.withdrawn_at AS "currentWithdrawnAt",
    l.status AS "lastStatus", l.scheduled_on AS "lastScheduledOn",
    l.due_date AS "lastDueDate", l.finished_on AS "lastFinishedOn",
    (
      SELECT max(d.finished_on) FROM tasks d
      WHERE d.recurring_task_id = r.id AND d.status = 'done'
    ) AS "lastDoneOn"
  FROM recurring_tasks r
  LEFT JOIN projects p ON p.id = r.project_id
  LEFT JOIN LATERAL (
    SELECT * FROM tasks t
    WHERE t.recurring_task_id = r.id AND t.completed_at IS NULL
    ORDER BY t.occurrence LIMIT 1
  ) c ON TRUE
  LEFT JOIN LATERAL (
    SELECT * FROM tasks t
    WHERE t.recurring_task_id = r.id AND t.completed_at IS NOT NULL
    ORDER BY t.occurrence DESC LIMIT 1
  ) l ON TRUE`;

const orderSql = Prisma.sql`
  ORDER BY
    CASE WHEN c.withdrawn_at IS NULL THEN COALESCE(c.due_date, c.scheduled_on) END
      ASC NULLS LAST,
    r.created_at DESC, r.id DESC`;

type ReadRow = Omit<RecurringTaskRow, 'userId'> & {
  currentId: string | null;
  currentAction: Task['action'] | null;
  currentDueDate: Date | null;
  currentScheduledOn: Date | null;
  currentWithdrawnAt: Date | null;
  lastStatus: Task['status'] | null;
  lastScheduledOn: Date | null;
  lastDueDate: Date | null;
  lastFinishedOn: Date | null;
  lastDoneOn: Date | null;
};

function toRecurringTask(row: ReadRow, currentDate: string): RecurringTask {
  const schedule = toSchedule(row);
  const last =
    row.lastScheduledOn &&
    toFinished({
      status: row.lastStatus,
      scheduledOn: row.lastScheduledOn,
      dueDate: row.lastDueDate,
      finishedOn: row.lastFinishedOn,
    });
  const current =
    row.currentScheduledOn &&
    toUnfinished({
      scheduledOn: row.currentScheduledOn,
      dueDate: row.currentDueDate,
    });
  const skipped = { finishedOn: currentDate, isDone: false };
  const upcoming =
    current && row.currentId && row.currentAction && !row.currentWithdrawnAt
      ? {
          taskId: row.currentId,
          ...current,
          action: row.currentAction,
          isCloseToLast: isCloseToLast(schedule, last, current),
          nextIfSkipped: row.archivedAt
            ? null
            : nextDate(schedule, { ...current, ...skipped }),
        }
      : null;
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    priority: row.priority,
    projectId: row.projectId,
    areaId: row.areaId,
    schedule,
    upcoming,
    resumesOn: upcoming
      ? null
      : suggestedDate(schedule, last, current, currentDate),
    lastDoneOn: row.lastDoneOn && fromDatabaseDate(row.lastDoneOn),
    pausedAt: row.pausedAt,
    archivedAt: row.archivedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

const suggestDate = (
  schedule: Schedule,
  last: Occurrence | null,
  current: Occurrence | undefined,
  currentDate: string,
) =>
  suggestedDate(
    schedule,
    last && toFinished(last),
    current ? toUnfinished(current) : null,
    currentDate,
  );

/** The whole schedule, and the date to move to unless nothing has changed. */
function changeSchedule(
  recurring: RecurringTaskRow,
  changes: UpdateSchedule,
  last: Occurrence | null,
  current: Occurrence | undefined,
  currentDate: string,
): { schedule: Schedule; date: string | null } {
  const before = toSchedule(recurring);
  const schedule = {
    repeatFrom: changes.repeatFrom ?? before.repeatFrom,
    every: changes.every ?? before.every,
    unit: changes.unit ?? before.unit,
    startsOn: changes.startsOn ?? before.startsOn,
  };
  const isNowOnSetDates =
    schedule.repeatFrom === 'schedule' && before.repeatFrom === 'completion';
  if (isNowOnSetDates && !changes.startsOn) {
    // Otherwise the pattern would count from a date with no meaning any more.
    schedule.startsOn = current
      ? fromDatabaseDate(current.scheduledOn)
      : last
        ? nextDate(before, toFinished(last))
        : before.startsOn;
  }
  if (isSameSchedule(before, schedule)) return { schedule, date: null };
  const date = dateAfterChange(
    before,
    schedule,
    last && toFinished(last),
    current ? toUnfinished(current) : null,
    currentDate,
  );
  return { schedule, date };
}

/**
 * What to change on a task that is not finished. Leaves alone each field that
 * no longer has the recurring task's old value, because the user changed it.
 */
function changesToCopy(
  task: Occurrence,
  before: RecurringTaskRow,
  after: RecurringTaskRow,
): Prisma.TaskUncheckedUpdateInput {
  const isInSamePlace =
    task.projectId === before.projectId && task.areaId === before.areaId;
  return {
    ...(task.title === before.title && { title: after.title }),
    ...((task.description ?? '') === (before.description ?? '') && {
      description: after.description,
    }),
    ...(task.priority === before.priority && { priority: after.priority }),
    ...(isInSamePlace && {
      projectId: after.projectId,
      areaId: after.areaId,
    }),
  };
}

function whyNotConvert(task: Task | null): string | null {
  if (!task) return 'Task not found';
  if (task.recurringTaskId) return 'This task already repeats';
  if (task.archivedAt) return 'An archived task cannot repeat';
  if (task.completedAt) return 'A finished task cannot repeat';
  return null;
}

function checkNotStopped({ archivedAt }: RecurringTaskRow) {
  if (archivedAt) {
    throw new ConflictException(
      'This has stopped repeating, so it cannot be paused or resumed',
    );
  }
}

function checkWhole(changes: UpdateSchedule): Schedule {
  const { repeatFrom, every, unit, startsOn } = changes;
  if (repeatFrom && every && unit && startsOn) {
    return { repeatFrom, every, unit, startsOn };
  }
  const missing = (['repeatFrom', 'every', 'unit', 'startsOn'] as const).filter(
    (field) => !changes[field],
  );
  throw new ValidationException(
    missing.map((field) => ({
      field,
      messages: [`${field} is needed without a recurring task`],
    })),
  );
}

const invalid = (field: string, message: string) =>
  new ValidationException([{ field, messages: [message] }]);

// Also used for another user's, so as not to reveal that it exists.
const notFound = () => new NotFoundException('Recurring task not found');

const isDuplicate = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2002';
