import type { ItemType } from '../events/item-fields.js';
import { Prisma } from '../generated/prisma/client.js';

const tables: Record<ItemType, Prisma.Sql> = {
  task: Prisma.sql`tasks`,
  project: Prisma.sql`projects`,
  area: Prisma.sql`areas`,
  book: Prisma.sql`books`,
  note: Prisma.sql`notes`,
  image: Prisma.sql`images`,
};

/** Whether the user has this item, including when it is archived. */
export async function itemExists(
  db: Prisma.TransactionClient,
  userId: string,
  itemType: ItemType,
  id: string,
  lock = Prisma.empty,
): Promise<boolean> {
  const found = await db.$queryRaw<unknown[]>`
    SELECT 1 FROM ${tables[itemType]}
    WHERE id = ${id}::uuid AND user_id = ${userId}::uuid
    ${lock}`;
  return found.length > 0;
}

/**
 * Makes simultaneous changes to the same item take turns until the transaction
 * ends, so that what it reads next stays true while it makes its change. Does
 * nothing if the user has no such item.
 */
export const lockItem = (
  db: Prisma.TransactionClient,
  userId: string,
  itemType: ItemType,
  id: string,
) => itemExists(db, userId, itemType, id, Prisma.sql`FOR UPDATE`);
