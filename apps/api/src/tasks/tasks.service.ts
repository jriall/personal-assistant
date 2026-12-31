import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { maxLength } from 'class-validator';
import { ValidationException } from '../errors/validation.js';
import { hasChanges } from '../events/event.js';
import { EventsService } from '../events/events.service.js';
import { Prisma } from '../generated/prisma/client.js';
import type { TaskAction, TaskStatus } from '../generated/prisma/enums.js';
import {
  attachmentsSql,
  itemAttachments,
} from '../attachments/attachment-rows.js';
import { imagesSql, itemImages } from '../images/image-rows.js';
import { isDuplicate } from '../prisma/is-duplicate.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { PlaceService } from '../projects/place.service.js';
import { OccurrencesService } from '../recurring-tasks/occurrences.service.js';
import { fromDatabaseDate, toDatabaseDate } from '../validation/date.js';
import { countValues } from '../validation/filter-counts.js';
import { anyOfSql, sortSql } from '../validation/list.js';
import { findPage, pageSql, toTotal } from '../validation/paging.js';
import { DESCRIPTION_MAX } from '../validation/text.js';
import { today } from '../validation/today.js';
import { withClaudeAddition } from './claude-addition.js';
import type {
  AddToDescription,
  CountTasks,
  CreateTask,
  ListTasks,
  Recurrence,
  Task,
  TaskCounts,
  TaskList,
  UpdateTask,
} from './task.dto.js';
import {
  taskArchivedEvent,
  taskCreatedEvent,
  taskRestoredEvent,
  taskUpdatedEvent,
} from './task-events.js';
import { sortColumns, viewQuery } from './task-views.js';

const select = {
  id: true,
  title: true,
  description: true,
  action: true,
  status: true,
  priority: true,
  dueDate: true,
  projectId: true,
  project: { select: { areaId: true } },
  areaId: true,
  completedAt: true,
  images: itemImages,
  attachments: itemAttachments,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
  recurringTaskId: true,
  occurrence: true,
  scheduledOn: true,
  finishedOn: true,
  withdrawnAt: true,
} satisfies Prisma.TaskSelect;

type TaskRow = Prisma.TaskGetPayload<{ select: typeof select }>;

/** A row of a list, whose area is already the one that applies. */
type ListedTask = Omit<
  TaskRow,
  'project' | 'occurrence' | 'scheduledOn' | 'withdrawnAt'
>;

const toTask = (
  { project, ...task }: ListedTask & Pick<TaskRow, 'project'>,
  recurrence: Recurrence | undefined,
): Task => ({
  id: task.id,
  title: task.title,
  description: task.description,
  action: task.action,
  status: task.status,
  priority: task.priority,
  projectId: task.projectId,
  areaId: project ? project.areaId : task.areaId,
  dueDate: task.dueDate && fromDatabaseDate(task.dueDate),
  completedAt: task.completedAt,
  finishedOn: task.finishedOn && fromDatabaseDate(task.finishedOn),
  recurrence: recurrence ?? null,
  images: task.images,
  attachments: task.attachments,
  archivedAt: task.archivedAt,
  createdAt: task.createdAt,
  updatedAt: task.updatedAt,
});

/** The fields that rules depend on, as they are before a change. */
type Current = Pick<
  TaskRow,
  'action' | 'dueDate' | 'projectId' | 'areaId' | 'completedAt'
>;

const NEW_TASK: Current = {
  action: 'inbox',
  dueDate: null,
  projectId: null,
  areaId: null,
  completedAt: null,
};

/** Which tasks a list shows. The area is their project's if they have one. */
function matchesSql(
  userId: string,
  timeZone: string,
  {
    view,
    projectId,
    areaId,
    recurringTaskId,
    action,
    status,
  }: Omit<ListTasks, 'sort' | 'direction' | 'limit' | 'offset'>,
) {
  const filters = [
    Prisma.sql`t.user_id = ${userId}::uuid`,
    Prisma.sql`t.withdrawn_at IS NULL`,
    ...(view ? [viewQuery(view, timeZone).where] : []),
    ...(projectId ? [Prisma.sql`t.project_id = ${projectId}::uuid`] : []),
    ...(areaId ? [Prisma.sql`a.id = ${areaId}::uuid`] : []),
    ...(recurringTaskId
      ? [Prisma.sql`t.recurring_task_id = ${recurringTaskId}::uuid`]
      : []),
    ...(action
      ? [anyOfSql(Prisma.sql`t.action`, Prisma.sql`"TaskAction"`, action)]
      : []),
    ...(status
      ? [anyOfSql(Prisma.sql`t.status`, Prisma.sql`"TaskStatus"`, status)]
      : []),
  ];
  return Prisma.sql`
    FROM tasks t
    LEFT JOIN projects p ON p.id = t.project_id
    LEFT JOIN areas a ON a.id =
      CASE WHEN t.project_id IS NULL THEN t.area_id ELSE p.area_id END
    WHERE ${Prisma.join(filters, ' AND ')}`;
}

/** Every method is limited to one user's tasks. */
@Injectable()
export class TasksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventsService,
    private readonly places: PlaceService,
    private readonly occurrences: OccurrencesService,
  ) {}

  /** Creates a task, or returns what an earlier attempt with its ID did. */
  async create(userId: string, input: CreateTask): Promise<Task> {
    const { id } = input;
    // First, because what the task was added to may have been archived since.
    const existing = id && (await this.findCreated(userId, id));
    if (existing) return existing;
    try {
      return await this.prisma.$transaction((db) =>
        this.createIn(db, userId, input),
      );
    } catch (error) {
      if (!id || !isDuplicate(error)) throw error;
      // Another attempt finished in the meantime.
      const created = await this.findCreated(userId, id);
      if (!created) throw error;
      return created;
    }
  }

  /** The same, as part of a larger change. */
  async createIn(
    db: Prisma.TransactionClient,
    userId: string,
    input: CreateTask,
  ): Promise<Task> {
    const changes = await this.applyRules(db, userId, NEW_TASK, input);
    const task = await db.task.create({
      data: { ...changes, id: input.id, userId, title: input.title },
      select,
    });
    await this.events.record(db, userId, taskCreatedEvent(task));
    return toTask(task, undefined);
  }

  /** Without a view, returns every task, including archived ones. */
  async list(
    userId: string,
    timeZone: string,
    {
      view,
      projectId,
      areaId,
      recurringTaskId,
      action,
      status,
      sort,
      direction,
      ...paging
    }: ListTasks,
  ): Promise<TaskList> {
    const orderBy = view && viewQuery(view, timeZone).orderBy;
    const order = [
      ...(sort ? [sortSql(sortColumns[sort], direction)] : []),
      ...(orderBy ? [orderBy] : []),
      // Two can be created at the same moment.
      ...(recurringTaskId ? [Prisma.sql`t.occurrence DESC`] : []),
      Prisma.sql`t.created_at DESC`,
      Prisma.sql`t.id DESC`,
    ];
    const matches = matchesSql(userId, timeZone, {
      view,
      projectId,
      areaId,
      recurringTaskId,
      action,
      status,
    });
    // Prisma cannot sort by the area that applies to a task, which is its
    // project's if it has one.
    const tasks = this.prisma.$queryRaw<ListedTask[]>`
      SELECT
        t.id, t.title, t.description, t.action, t.status, t.priority,
        t.due_date AS "dueDate", t.project_id AS "projectId",
        a.id AS "areaId", t.completed_at AS "completedAt",
        ${imagesSql(Prisma.sql`i.task_id`, Prisma.sql`t.id`)},
        ${attachmentsSql(Prisma.sql`att.task_id`, Prisma.sql`t.id`)},
        t.archived_at AS "archivedAt", t.created_at AS "createdAt",
        t.updated_at AS "updatedAt", t.finished_on AS "finishedOn",
        t.recurring_task_id AS "recurringTaskId"
      ${matches}
      ORDER BY ${Prisma.join(order)}
      ${pageSql(paging)}`;
    const { items, total } = await findPage(paging, tasks, async () =>
      toTotal(
        await this.prisma.$queryRaw`SELECT count(*)::int AS total ${matches}`,
      ),
    );
    const recurrences = await this.occurrences.describe(
      this.prisma,
      userId,
      items,
    );
    return {
      items: items.map((task) =>
        toTask({ ...task, project: null }, recurrences.get(task.id)),
      ),
      total,
    };
  }

  async count(
    userId: string,
    timeZone: string,
    { view, projectId, areaId }: CountTasks,
  ): Promise<TaskCounts> {
    const count = (column: Prisma.Sql, others: CountTasks) =>
      countValues(
        this.prisma,
        column,
        Prisma.sql`t.id`,
        matchesSql(userId, timeZone, { view, ...others }),
      );
    const [project, area] = await Promise.all([
      count(Prisma.sql`t.project_id`, { areaId }),
      count(Prisma.sql`a.id`, { projectId }),
    ]);
    return { project, area };
  }

  /** Also returns archived tasks. */
  async get(userId: string, id: string): Promise<Task> {
    return this.describe(
      this.prisma,
      userId,
      await this.find(this.prisma, userId, id),
    );
  }

  update(
    userId: string,
    timeZone: string,
    id: string,
    { finishedOn, ...input }: UpdateTask,
  ): Promise<Task> {
    return this.occurrences.changeTask(userId, id, async (db, recurring) => {
      let before = await this.find(db, userId, id);
      const changes = await this.applyRules(db, userId, before, input);
      const { completedAt = before.completedAt } = changes;
      const currentDate = today(timeZone);
      if (finishedOn) {
        checkFinishedOn(finishedOn, currentDate, before, completedAt);
      }
      const isFinishing = !before.completedAt && completedAt !== null;
      const isReopening = before.completedAt !== null && !completedAt;
      if (recurring && isReopening) {
        await this.occurrences.prepareToReopen(db, recurring, id);
        before = await this.find(db, userId, id);
      }
      const day = finishedOn ?? (isFinishing ? currentDate : undefined);
      const after = await db.task.update({
        where: { id, userId },
        data: {
          ...changes,
          ...(recurring && {
            finishedOn: isReopening ? null : day && toDatabaseDate(day),
          }),
        },
        select,
      });
      const event = taskUpdatedEvent(before, after);
      if (hasChanges(event)) await this.events.record(db, userId, event);
      if (recurring && isFinishing) {
        await this.occurrences.showNext(db, recurring);
      } else if (
        recurring &&
        after.finishedOn &&
        after.finishedOn.getTime() !== before.finishedOn?.getTime()
      ) {
        await this.occurrences.moveNext(db, recurring, id);
      }
      return this.describe(db, userId, after);
    });
  }

  /**
   * Adds text from Claude to the end of the description. It reads what is there
   * once the task is locked, so that it can never lose a change to it.
   */
  addFromClaude(
    userId: string,
    timeZone: string,
    id: string,
    { text }: AddToDescription,
  ): Promise<Task> {
    return this.occurrences.changeTask(userId, id, async (db) => {
      const before = await this.find(db, userId, id);
      const description = withClaudeAddition(
        before.description,
        text,
        timeZone,
      );
      if (!maxLength(description, DESCRIPTION_MAX)) {
        throw invalid(
          'text',
          `The description would be longer than ${DESCRIPTION_MAX} characters`,
        );
      }
      const after = await db.task.update({
        where: { id, userId },
        data: { description },
        select,
      });
      await this.events.record(db, userId, taskUpdatedEvent(before, after));
      return this.describe(db, userId, after);
    });
  }

  archive(userId: string, timeZone: string, id: string): Promise<Task> {
    return this.occurrences.changeTask(userId, id, async (db, recurring) => {
      const before = await this.find(db, userId, id);
      // Archiving twice, such as on a retry, keeps the original time.
      if (before.archivedAt) return this.describe(db, userId, before);
      if (recurring && !before.completedAt) {
        const currentDate = today(timeZone);
        await this.occurrences.skipAndArchive(db, recurring, id, currentDate);
        return this.describe(db, userId, await this.find(db, userId, id));
      }
      const after = await db.task.update({
        where: { id, userId },
        data: { archivedAt: new Date() },
        select,
      });
      await this.events.record(db, userId, taskArchivedEvent(after));
      return this.describe(db, userId, after);
    });
  }

  restore(userId: string, id: string): Promise<Task> {
    return this.occurrences.changeTask(userId, id, async (db, recurring) => {
      const before = await this.find(db, userId, id);
      if (!before.archivedAt) return this.describe(db, userId, before);
      if (recurring) {
        await this.occurrences.restore(db, recurring, id);
        return this.describe(db, userId, await this.find(db, userId, id));
      }
      const after = await db.task.update({
        where: { id, userId },
        data: { archivedAt: null },
        select,
      });
      await this.events.record(db, userId, taskRestoredEvent(before, after));
      return this.describe(db, userId, after);
    });
  }

  /** The task that has an ID, if any. Refuses one that is not the user's. */
  private async findCreated(userId: string, id: string): Promise<Task | null> {
    // Looks at every user's, because IDs are shared. The message is the same
    // whoever it belongs to, so as not to reveal that.
    if (!(await this.prisma.task.findUnique({ where: { id } }))) return null;
    const task = await this.prisma.task.findUnique({
      where: { id, userId, withdrawnAt: null },
      select,
    });
    if (!task) throw new ConflictException('This ID is already used');
    return this.describe(this.prisma, userId, task);
  }

  /** A hidden occurrence is not found, as if it did not exist yet. */
  private async find(
    db: Prisma.TransactionClient,
    userId: string,
    id: string,
  ): Promise<TaskRow> {
    const task = await db.task.findUnique({
      where: { id, userId, withdrawnAt: null },
      select,
    });
    if (!task) throw notFound();
    return task;
  }

  private async describe(
    db: Prisma.TransactionClient,
    userId: string,
    task: TaskRow,
  ): Promise<Task> {
    const recurrences = await this.occurrences.describe(db, userId, [task]);
    return toTask(task, recurrences.get(task.id));
  }

  /** Returns what to save, or throws if the result would break a rule. */
  private async applyRules(
    db: Prisma.TransactionClient,
    userId: string,
    current: Current,
    input: UpdateTask,
  ) {
    const { title, description, action, status, priority } = input;
    const dueDate =
      input.dueDate == null ? input.dueDate : toDatabaseDate(input.dueDate);
    checkDueDate(
      action ?? current.action,
      dueDate === undefined ? current.dueDate : dueDate,
    );
    return {
      title,
      description,
      action,
      status,
      priority,
      dueDate,
      completedAt: status && completedAt(status, current),
      ...(await this.places.change(db, userId, 'task', current, input)),
    };
  }
}

function checkDueDate(action: TaskAction, dueDate: Date | null) {
  if (action === 'scheduled' && !dueDate) {
    throw invalid('dueDate', 'A scheduled task must have a due date');
  }
}

function checkFinishedOn(
  finishedOn: string,
  currentDate: string,
  { recurringTaskId }: TaskRow,
  completedAt: Date | null,
) {
  const message = !recurringTaskId
    ? 'Only a recurring task has the day it was finished'
    : !completedAt
      ? 'Only a finished task has the day it was finished'
      : finishedOn > currentDate
        ? 'The day it was finished cannot be in the future'
        : null;
  if (message) throw invalid('finishedOn', message);
}

/** Moving between the two finished statuses keeps the original time. */
function completedAt(status: TaskStatus, current: Current): Date | null {
  const isFinished = status === 'done' || status === 'not_doing';
  return isFinished ? (current.completedAt ?? new Date()) : null;
}

const invalid = (field: string, message: string) =>
  new ValidationException([{ field, messages: [message] }]);

// Also used for another user's task, so as not to reveal that it exists.
const notFound = () => new NotFoundException('Task not found');
