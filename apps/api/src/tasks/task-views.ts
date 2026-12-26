import { Prisma } from '../generated/prisma/client.js';
import type { TaskAction } from '../generated/prisma/enums.js';
import { sortSql } from '../validation/list.js';

export const TaskView = {
  inbox: 'inbox',
  next: 'next',
  waiting: 'waiting',
  scheduled: 'scheduled',
  someday: 'someday',
  completed: 'completed',
  archived: 'archived',
  active: 'active',
} as const;
export type TaskView = (typeof TaskView)[keyof typeof TaskView];

export const TaskSort = {
  title: 'title',
  status: 'status',
  priority: 'priority',
  dueDate: 'dueDate',
  project: 'project',
  area: 'area',
  action: 'action',
} as const;
export type TaskSort = (typeof TaskSort)[keyof typeof TaskSort];

// These refer to tasks as t, and to a task's project and area as p and a.

/** Statuses, priorities and actions sort in the order the schema lists them. */
export const sortColumns: Record<TaskSort, Prisma.Sql> = {
  title: Prisma.sql`lower(t.title)`,
  status: Prisma.sql`t.status`,
  priority: Prisma.sql`t.priority`,
  dueDate: Prisma.sql`t.due_date`,
  project: Prisma.sql`lower(p.name)`,
  area: Prisma.sql`lower(a.name)`,
  action: Prisma.sql`t.action`,
};

type Query = {
  where: Prisma.Sql;
  /** Tasks that tie are sorted newest first. */
  orderBy?: Prisma.Sql;
};

const withAction = (action: TaskAction) => Prisma.sql`(
  t.archived_at IS NULL
  AND t.status IN ('not_started', 'in_progress')
  AND t.action = ${action}::"TaskAction"
)`;

/** Which tasks a view shows, and in what order. */
export function viewQuery(view: TaskView, today: string): Query {
  switch (view) {
    case 'inbox':
    case 'waiting':
    case 'someday':
      return { where: withAction(view) };
    case 'next':
      return {
        where: Prisma.sql`(
          ${withAction('next')}
          OR (${withAction('scheduled')} AND t.due_date <= ${today}::date)
        )`,
        orderBy: sortSql(sortColumns.priority),
      };
    case 'scheduled':
      return { where: withAction(view), orderBy: sortSql(sortColumns.dueDate) };
    case 'completed':
      return {
        where: Prisma.sql`(
          t.archived_at IS NULL AND t.status IN ('done', 'not_doing')
        )`,
        orderBy: Prisma.sql`t.completed_at DESC`,
      };
    case 'archived':
      return { where: Prisma.sql`t.archived_at IS NOT NULL` };
    case 'active':
      return { where: Prisma.sql`t.archived_at IS NULL` };
  }
}
