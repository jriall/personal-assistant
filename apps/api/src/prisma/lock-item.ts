import { Prisma } from '../generated/prisma/client.js';

const tables = {
  task: Prisma.sql`tasks`,
  project: Prisma.sql`projects`,
  area: Prisma.sql`areas`,
  book: Prisma.sql`books`,
  note: Prisma.sql`notes`,
  birthday: Prisma.sql`birthdays`,
  recurring_task: Prisma.sql`recurring_tasks`,
};
export type ItemType = keyof typeof tables;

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

/**
 * Stops an item from being changed, such as archived, until the transaction
 * ends. Unlike `lockItem`, several transactions can do this at once, so adding
 * things to the same project does not have to take turns.
 */
export const holdItem = (
  db: Prisma.TransactionClient,
  userId: string,
  itemType: ItemType,
  id: string,
) => itemExists(db, userId, itemType, id, Prisma.sql`FOR SHARE`);
