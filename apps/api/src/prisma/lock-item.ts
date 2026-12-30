import { Prisma } from '../generated/prisma/client.js';

const tables = {
  task: Prisma.sql`tasks`,
  project: Prisma.sql`projects`,
  area: Prisma.sql`areas`,
  book: Prisma.sql`books`,
  note: Prisma.sql`notes`,
  birthday: Prisma.sql`birthdays`,
  habit: Prisma.sql`habits`,
  recurring_task: Prisma.sql`recurring_tasks`,
};
export type ItemType = keyof typeof tables;

/**
 * Whether the user has this item, including when it is archived. Leaves out
 * hidden occurrences of recurring tasks, which nothing outside may see.
 */
export const itemExists = (
  db: Prisma.TransactionClient,
  userId: string,
  itemType: ItemType,
  id: string,
) =>
  findItem(
    db,
    userId,
    itemType,
    id,
    itemType === 'task' ? Prisma.sql`AND withdrawn_at IS NULL` : Prisma.empty,
  );

async function findItem(
  db: Prisma.TransactionClient,
  userId: string,
  itemType: ItemType,
  id: string,
  end: Prisma.Sql,
): Promise<boolean> {
  const found = await db.$queryRaw<unknown[]>`
    SELECT 1 FROM ${tables[itemType]}
    WHERE id = ${id}::uuid AND user_id = ${userId}::uuid
    ${end}`;
  return found.length > 0;
}

/**
 * Makes simultaneous changes to the same item take turns until the transaction
 * ends, so that what it reads next stays true while it makes its change. Does
 * nothing if the user has no such item. Also locks a hidden occurrence, because
 * the rules for recurring tasks change those.
 */
export const lockItem = (
  db: Prisma.TransactionClient,
  userId: string,
  itemType: ItemType,
  id: string,
) => findItem(db, userId, itemType, id, Prisma.sql`FOR UPDATE`);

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
) => findItem(db, userId, itemType, id, Prisma.sql`FOR SHARE`);
