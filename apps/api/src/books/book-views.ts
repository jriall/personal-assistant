import { Prisma } from '../generated/prisma/client.js';
import type { BookStatus } from '../generated/prisma/enums.js';
import { sortSql } from '../validation/list.js';

export const BookView = {
  reading: 'reading',
  want_to_read: 'want_to_read',
  read: 'read',
  archived: 'archived',
  active: 'active',
} as const;
export type BookView = (typeof BookView)[keyof typeof BookView];

export const BookSort = {
  title: 'title',
  author: 'author',
  status: 'status',
  rating: 'rating',
  startDate: 'startDate',
  finishDate: 'finishDate',
} as const;
export type BookSort = (typeof BookSort)[keyof typeof BookSort];

// These refer to books as b.

/** Statuses sort in the order the schema lists them. */
export const sortColumns: Record<BookSort, Prisma.Sql> = {
  title: Prisma.sql`lower(b.title)`,
  author: Prisma.sql`lower(b.author)`,
  status: Prisma.sql`b.status`,
  rating: Prisma.sql`b.rating`,
  startDate: Prisma.sql`b.start_date`,
  finishDate: Prisma.sql`b.finish_date`,
};

type Query = {
  where: Prisma.Sql;
  /** Books that tie are sorted newest first. */
  orderBy?: Prisma.Sql;
};

const withStatus = (status: BookStatus) =>
  Prisma.sql`(b.archived_at IS NULL AND b.status = ${status}::"BookStatus")`;

/** Which books a view shows, and in what order. */
export function viewQuery(view: BookView): Query {
  switch (view) {
    case 'want_to_read':
      return { where: withStatus(view) };
    case 'reading':
      return {
        where: withStatus(view),
        orderBy: sortSql(sortColumns.startDate, 'desc'),
      };
    case 'read':
      return {
        where: withStatus(view),
        orderBy: sortSql(sortColumns.finishDate, 'desc'),
      };
    case 'archived':
      return { where: Prisma.sql`b.archived_at IS NOT NULL` };
    case 'active':
      return { where: Prisma.sql`b.archived_at IS NULL` };
  }
}
