import type { Prisma } from '../generated/prisma/client.js';
import type { TaskAction } from '../generated/prisma/enums.js';
import { toDatabaseDate } from '../validation/date.js';

export const TaskView = {
  inbox: 'inbox',
  next: 'next',
  waiting: 'waiting',
  scheduled: 'scheduled',
  someday: 'someday',
  completed: 'completed',
  archived: 'archived',
} as const;
export type TaskView = (typeof TaskView)[keyof typeof TaskView];

type Query = {
  where: Prisma.TaskWhereInput;
  /** Tasks that tie are sorted newest first. */
  orderBy?: Prisma.TaskOrderByWithRelationInput;
};

const withAction = (action: TaskAction): Prisma.TaskWhereInput => ({
  archivedAt: null,
  status: { in: ['not_started', 'in_progress'] },
  action,
});

/** Which tasks a view shows, and in what order. */
export function viewQuery(view: TaskView, today: string): Query {
  switch (view) {
    case 'inbox':
    case 'waiting':
    case 'someday':
      return { where: withAction(view) };
    case 'next':
      return {
        where: {
          OR: [
            withAction('next'),
            {
              ...withAction('scheduled'),
              dueDate: { lte: toDatabaseDate(today) },
            },
          ],
        },
        orderBy: { priority: { sort: 'asc', nulls: 'last' } },
      };
    case 'scheduled':
      return { where: withAction(view), orderBy: { dueDate: 'asc' } };
    case 'completed':
      return {
        where: { archivedAt: null, status: { in: ['done', 'not_doing'] } },
        orderBy: { completedAt: 'desc' },
      };
    case 'archived':
      return { where: { archivedAt: { not: null } } };
  }
}
