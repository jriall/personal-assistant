import { Injectable, NotFoundException } from '@nestjs/common';
import { AreasService } from '../areas/areas.service.js';
import { ValidationException } from '../errors/validation.js';
import { Prisma } from '../generated/prisma/client.js';
import type { TaskAction, TaskStatus } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ProjectsService } from '../projects/projects.service.js';
import { fromDatabaseDate, toDatabaseDate } from '../validation/date.js';
import { anyOfSql, sortSql } from '../validation/list.js';
import { findPage, pageSql, toTotal } from '../validation/paging.js';
import { today } from '../validation/today.js';
import type {
  CreateTask,
  ListTasks,
  Task,
  TaskList,
  UpdateTask,
} from './task.dto.js';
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
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.TaskSelect;

type TaskRow = Prisma.TaskGetPayload<{ select: typeof select }>;

/** A row of a list, whose area is already the one that applies. */
type ListedTask = Omit<TaskRow, 'project'>;

const toTask = ({ project, ...task }: TaskRow): Task => ({
  ...task,
  areaId: project ? project.areaId : task.areaId,
  dueDate: task.dueDate && fromDatabaseDate(task.dueDate),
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

/** Every method is limited to one user's tasks. */
@Injectable()
export class TasksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projects: ProjectsService,
    private readonly areas: AreasService,
  ) {}

  async create(userId: string, input: CreateTask): Promise<Task> {
    const changes = await this.applyRules(this.prisma, userId, NEW_TASK, input);
    const task = await this.prisma.task.create({
      data: { ...changes, userId, title: input.title },
      select,
    });
    return toTask(task);
  }

  /** Without a view, returns every task, including archived ones. */
  async list(
    userId: string,
    timeZone: string,
    {
      view,
      projectId,
      areaId,
      action,
      status,
      sort,
      direction,
      ...paging
    }: ListTasks,
  ): Promise<TaskList> {
    const { where, orderBy } = view
      ? viewQuery(view, today(timeZone))
      : { where: Prisma.sql`TRUE` };
    const filters = [
      Prisma.sql`t.user_id = ${userId}::uuid`,
      where,
      ...(projectId ? [Prisma.sql`t.project_id = ${projectId}::uuid`] : []),
      ...(areaId ? [Prisma.sql`a.id = ${areaId}::uuid`] : []),
      ...(action
        ? [anyOfSql(Prisma.sql`t.action`, Prisma.sql`"TaskAction"`, action)]
        : []),
      ...(status
        ? [anyOfSql(Prisma.sql`t.status`, Prisma.sql`"TaskStatus"`, status)]
        : []),
    ];
    const order = [
      ...(sort ? [sortSql(sortColumns[sort], direction)] : []),
      ...(orderBy ? [orderBy] : []),
      Prisma.sql`t.created_at DESC`,
      Prisma.sql`t.id DESC`,
    ];
    const matches = Prisma.sql`
      FROM tasks t
      LEFT JOIN projects p ON p.id = t.project_id
      LEFT JOIN areas a ON a.id =
        CASE WHEN t.project_id IS NULL THEN t.area_id ELSE p.area_id END
      WHERE ${Prisma.join(filters, ' AND ')}`;
    // Prisma cannot sort by the area that applies to a task, which is its
    // project's if it has one.
    const tasks = this.prisma.$queryRaw<ListedTask[]>`
      SELECT
        t.id, t.title, t.description, t.action, t.status, t.priority,
        t.due_date AS "dueDate", t.project_id AS "projectId",
        a.id AS "areaId", t.completed_at AS "completedAt",
        t.archived_at AS "archivedAt", t.created_at AS "createdAt",
        t.updated_at AS "updatedAt"
      ${matches}
      ORDER BY ${Prisma.join(order)}
      ${pageSql(paging)}`;
    const { items, total } = await findPage(paging, tasks, async () =>
      toTotal(
        await this.prisma.$queryRaw`SELECT count(*)::int AS total ${matches}`,
      ),
    );
    return {
      items: items.map((task) => toTask({ ...task, project: null })),
      total,
    };
  }

  /** Also returns archived tasks. */
  async get(userId: string, id: string): Promise<Task> {
    const task = await this.prisma.task.findUnique({
      where: { id, userId },
      select,
    });
    if (!task) throw notFound();
    return toTask(task);
  }

  update(userId: string, id: string, input: UpdateTask): Promise<Task> {
    return this.prisma.$transaction(async (db) => {
      // The rules depend on the saved fields, so make simultaneous changes to
      // the same task take turns.
      await db.$queryRaw`
        SELECT 1 FROM tasks
        WHERE id = ${id}::uuid AND user_id = ${userId}::uuid
        FOR UPDATE`;
      const current = await db.task.findUnique({ where: { id, userId } });
      if (!current) throw notFound();
      const task = await db.task.update({
        where: { id, userId },
        data: await this.applyRules(db, userId, current, input),
        select,
      });
      return toTask(task);
    });
  }

  async archive(userId: string, id: string): Promise<Task> {
    // Archiving twice, such as on a retry, keeps the original time.
    await this.prisma.task.updateMany({
      where: { id, userId, archivedAt: null },
      data: { archivedAt: new Date() },
    });
    return this.get(userId, id);
  }

  async restore(userId: string, id: string): Promise<Task> {
    await this.prisma.task.updateMany({
      where: { id, userId, archivedAt: { not: null } },
      data: { archivedAt: null },
    });
    return this.get(userId, id);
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
      ...(await this.place(db, userId, current, input)),
    };
  }

  /** Works out the project and area to save. */
  private async place(
    db: Prisma.TransactionClient,
    userId: string,
    current: Current,
    { projectId = current.projectId, areaId }: UpdateTask,
  ) {
    if (projectId && areaId) {
      throw invalid('areaId', "A task in a project takes the project's area");
    }
    // A task already in an archived project or area may stay there.
    if (projectId && projectId !== current.projectId) {
      await this.projects.checkCanAddTo(userId, projectId, db);
    }
    if (areaId && areaId !== current.areaId) {
      await this.areas.checkCanAddTo(userId, areaId, db);
    }
    return { projectId, areaId: projectId ? null : areaId };
  }
}

function checkDueDate(action: TaskAction, dueDate: Date | null) {
  if (action === 'scheduled' && !dueDate) {
    throw invalid('dueDate', 'A scheduled task must have a due date');
  }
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
