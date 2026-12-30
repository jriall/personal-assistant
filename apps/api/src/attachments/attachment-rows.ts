import { Prisma } from '../generated/prisma/client.js';

/** What the API returns about an attachment. */
export const attachmentSelect = {
  id: true,
  name: true,
  mimeType: true,
  sizeBytes: true,
} satisfies Prisma.AttachmentSelect;

/** Leaves out deleted attachments, and puts the oldest first. */
export const itemAttachments = {
  where: { deletedAt: null },
  orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  select: attachmentSelect,
} satisfies Prisma.Task$attachmentsArgs;

/**
 * The same for queries written in SQL. Takes the column of `attachments`, as
 * `att`, that refers to the item, and the item's ID.
 */
export const attachmentsSql = (column: Prisma.Sql, itemId: Prisma.Sql) =>
  Prisma.sql`COALESCE((
    SELECT json_agg(
      json_build_object(
        'id', att.id, 'name', att.name, 'mimeType', att.mime_type,
        'sizeBytes', att.size_bytes
      )
      ORDER BY att.created_at, att.id
    )
    FROM attachments att
    WHERE ${column} = ${itemId} AND att.deleted_at IS NULL
  ), '[]') AS attachments`;
