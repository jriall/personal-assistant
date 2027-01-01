import { Prisma } from '../generated/prisma/client.js';
import type { Cover } from './cover.dto.js';

/** What the API returns about a cover. */
export const coverSelect = {
  id: true,
  width: true,
  height: true,
  position: true,
} satisfies Prisma.CoverSelect;

/** Only the one that is there now. The database allows no more. */
export const itemCovers = {
  where: { deletedAt: null },
  select: coverSelect,
} satisfies Prisma.Note$coversArgs;

/** Prisma gives a list, because earlier covers keep their rows. */
export const withCover = <Row extends { covers: Cover[] }>({
  covers,
  ...item
}: Row) => ({ ...item, cover: covers[0] ?? null });

/**
 * The same for queries written in SQL. Takes the column of `covers`, as `cov`,
 * that refers to the item, and the item's ID.
 */
export const coverSql = (column: Prisma.Sql, itemId: Prisma.Sql) =>
  Prisma.sql`(
    SELECT json_build_object(
      'id', cov.id, 'width', cov.width, 'height', cov.height,
      'position', cov.position
    )
    FROM covers cov
    WHERE ${column} = ${itemId} AND cov.deleted_at IS NULL
  ) AS cover`;
