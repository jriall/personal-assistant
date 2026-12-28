import type { Prisma } from '../generated/prisma/client.js';
import { fromDatabaseDate } from '../validation/date.js';
import { itemFields, type ItemType } from './item-fields.js';

/** An item as it is saved, including its text, so never store or log it. */
export type SavedItem = Record<string, unknown>;

type Find = (
  db: Prisma.TransactionClient,
  where: { id: string; userId: string },
) => Promise<SavedItem | null>;

const inProject = { project: { select: { areaId: true } } };

/** The area that applies is the project's, for something in a project. */
const withArea = <
  T extends {
    areaId: string | null;
    project: { areaId: string | null } | null;
  },
>(
  item: T | null,
) => item && { ...item, areaId: (item.project ?? item).areaId };

const finders: Record<ItemType, Find> = {
  task: async (db, where) =>
    withArea(await db.task.findUnique({ where, include: inProject })),
  note: async (db, where) =>
    withArea(await db.note.findUnique({ where, include: inProject })),
  project: (db, where) => db.project.findUnique({ where }),
  area: (db, where) => db.area.findUnique({ where }),
  book: async (db, where) => {
    const book = await db.book.findUnique({
      where,
      // Always in the same order, so that it does not look like a change.
      include: { areas: { orderBy: { areaId: 'asc' } } },
    });
    return book && { ...book, areaIds: book.areas.map(({ areaId }) => areaId) };
  },
  image: async (db, where) => {
    const image = await db.image.findUnique({ where });
    if (!image) return null;
    const { taskId, projectId, areaId, bookId, noteId } = image;
    const items = {
      task: taskId,
      project: projectId,
      area: areaId,
      book: bookId,
      note: noteId,
    };
    const [itemType, itemId] =
      Object.entries(items).find(([, id]) => id !== null) ?? [];
    return { ...image, itemType, itemId };
  },
};

export const findItem = (
  db: Prisma.TransactionClient,
  itemType: ItemType,
  where: { id: string; userId: string },
) => finders[itemType](db, where);

type Json = Prisma.InputJsonValue | null;

const toLength = (value: unknown) =>
  typeof value === 'string' ? value.length : 0;

function toJson(value: unknown, treatment: 'value' | 'date'): Json {
  if (value instanceof Date) {
    return treatment === 'date' ? fromDatabaseDate(value) : value.toISOString();
  }
  return (value ?? null) as Json;
}

/** Everything that events may say about an item, and nothing else. */
export function toState(itemType: ItemType, item: SavedItem) {
  const state: Record<string, Json> = {};
  for (const [field, treatment] of Object.entries(itemFields[itemType])) {
    if (treatment === 'ignored') continue;
    if (treatment === 'text') state[`${field}Length`] = toLength(item[field]);
    else state[field] = toJson(item[field], treatment);
  }
  return state;
}

/** The fields that differ, with the old and new value of each. */
export function toChanges(
  itemType: ItemType,
  before: SavedItem,
  after: SavedItem,
) {
  const changes: Record<string, Prisma.InputJsonObject> = {};
  for (const [field, treatment] of Object.entries(itemFields[itemType])) {
    if (treatment === 'ignored') continue;
    const [old, new_] = [before[field], after[field]];
    if (treatment === 'text') {
      // Compares the text itself, because its length can stay the same.
      if ((old ?? '') === (new_ ?? '')) continue;
      changes[field] = { fromLength: toLength(old), toLength: toLength(new_) };
    } else {
      const [from, to] = [toJson(old, treatment), toJson(new_, treatment)];
      if (JSON.stringify(from) !== JSON.stringify(to)) {
        changes[field] = { from, to };
      }
    }
  }
  return changes;
}
