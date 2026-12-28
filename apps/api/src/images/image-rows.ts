import { Prisma } from '../generated/prisma/client.js';
import type { ImageItem } from './image.dto.js';

/** What the API returns about an image. */
export const imageSelect = {
  id: true,
  width: true,
  height: true,
} satisfies Prisma.ImageSelect;

/** Leaves out deleted images, and puts the oldest first. */
export const itemImages = {
  where: { deletedAt: null },
  orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  select: imageSelect,
} satisfies Prisma.Task$imagesArgs;

/**
 * The same for queries written in SQL. Takes the column of `images` that refers
 * to the item, and the item's ID.
 */
export const imagesSql = (column: Prisma.Sql, itemId: Prisma.Sql) =>
  Prisma.sql`COALESCE((
    SELECT json_agg(
      json_build_object('id', i.id, 'width', i.width, 'height', i.height)
      ORDER BY i.created_at, i.id
    )
    FROM images i
    WHERE ${column} = ${itemId} AND i.deleted_at IS NULL
  ), '[]') AS images`;

/** The columns that say which item an image belongs to. */
export const itemColumns = ({ itemType, itemId }: ImageItem) => ({
  taskId: itemType === 'task' ? itemId : null,
  projectId: itemType === 'project' ? itemId : null,
  areaId: itemType === 'area' ? itemId : null,
  bookId: itemType === 'book' ? itemId : null,
  noteId: itemType === 'note' ? itemId : null,
});
