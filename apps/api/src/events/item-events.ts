import type {
  Area,
  Book,
  Image,
  Note,
  Prisma,
  Project,
  Task,
} from '../generated/prisma/client.js';
import { fromDatabaseDate } from '../validation/date.js';

/** Every event about an item. What changed, such as its status, is in the data. */
export type ItemEvent =
  | `${'task' | 'project' | 'area' | 'book' | 'note'}.${'created' | 'updated' | 'archived' | 'restored'}`
  | `image.${'created' | 'deleted'}`;

/** Items as they are saved, including their text, so never store or log them. */
type Items = {
  task: Task;
  project: Project;
  area: Area;
  book: Book & { areaIds: string[] };
  note: Note;
  image: Image;
};
export type ItemType = keyof Items;

/** Only the length of text is kept, because it is what the user wrote. */
type Treatment = 'keep' | 'keep date' | 'keep length' | 'ignore';

const common = {
  id: 'ignore', // the event has its own column for each of these
  userId: 'ignore',
  createdAt: 'keep',
  updatedAt: 'ignore',
} as const;

/**
 * What events hold about each item: its own columns, as they are saved. Every
 * column must be listed, so that nobody can add one without deciding. Events
 * outlive the code, so do not rename a field or change what it means.
 */
const fields: { [T in ItemType]: Record<keyof Items[T], Treatment> } = {
  task: {
    ...common,
    title: 'keep length',
    description: 'keep length',
    action: 'keep',
    status: 'keep',
    priority: 'keep',
    dueDate: 'keep date',
    projectId: 'keep',
    areaId: 'keep', // empty in a project, whose own events say its area
    completedAt: 'keep',
    archivedAt: 'keep',
  },
  project: {
    ...common,
    name: 'keep length',
    description: 'keep length',
    status: 'keep',
    dueDate: 'keep date',
    areaId: 'keep',
    archivedAt: 'keep',
  },
  area: {
    ...common,
    name: 'keep length',
    description: 'keep length',
    archivedAt: 'keep',
  },
  book: {
    ...common,
    title: 'keep length',
    author: 'keep length',
    description: 'keep length',
    status: 'keep',
    rating: 'keep',
    startDate: 'keep date',
    finishDate: 'keep date',
    areaIds: 'keep',
    archivedAt: 'keep',
  },
  note: {
    ...common,
    title: 'keep length',
    description: 'keep length',
    projectId: 'keep',
    areaId: 'keep', // empty in a project, whose own events say its area
    archivedAt: 'keep',
  },
  image: {
    ...common,
    taskId: 'keep',
    projectId: 'keep',
    areaId: 'keep',
    bookId: 'keep',
    noteId: 'keep',
    fileKey: 'ignore',
    width: 'keep',
    height: 'keep',
    sizeBytes: 'keep',
    deletedAt: 'keep',
    filesDeletedAt: 'ignore',
  },
};

type Json = Prisma.InputJsonValue | null;
type Values = Record<string, unknown>;

/** The fields to keep, and what events call them. */
const keptFields = (itemType: ItemType) =>
  Object.entries(fields[itemType])
    .filter(([, treatment]) => treatment !== 'ignore')
    .map(([field, treatment]) => ({
      field,
      treatment,
      name: treatment === 'keep length' ? `${field}Length` : field,
    }));

function toJson(value: unknown, treatment: Treatment): Json {
  if (treatment === 'keep length') return String(value ?? '').length;
  if (value instanceof Date) {
    return treatment === 'keep date'
      ? fromDatabaseDate(value)
      : value.toISOString();
  }
  return (value ?? null) as Json;
}

/** Everything that events hold about an item. */
export const toState = (itemType: ItemType, item: Values) =>
  Object.fromEntries(
    keptFields(itemType).map(({ field, treatment, name }) => [
      name,
      toJson(item[field], treatment),
    ]),
  );

/** The old and new value of each field that differs. */
export function toChanges(itemType: ItemType, before: Values, after: Values) {
  const [from, to] = [toState(itemType, before), toState(itemType, after)];
  const changed = keptFields(itemType).filter(({ field, treatment, name }) =>
    treatment === 'keep length'
      ? // New text can have the same length. No text can be null or empty.
        (before[field] ?? '') !== (after[field] ?? '')
      : JSON.stringify(from[name]) !== JSON.stringify(to[name]),
  );
  return Object.fromEntries(
    changed.map(({ name }) => [name, { from: from[name], to: to[name] }]),
  );
}

type Find<Item> = (
  db: Prisma.TransactionClient,
  where: { id: string; userId: string },
) => Promise<Item | null>;

const finders: { [T in ItemType]: Find<Items[T]> } = {
  task: (db, where) => db.task.findUnique({ where }),
  project: (db, where) => db.project.findUnique({ where }),
  area: (db, where) => db.area.findUnique({ where }),
  note: (db, where) => db.note.findUnique({ where }),
  image: (db, where) => db.image.findUnique({ where }),
  book: async (db, where) => {
    // Always in the same order, so that it does not look like a change.
    const include = { areas: { orderBy: { areaId: 'asc' } } } as const;
    const book = await db.book.findUnique({ where, include });
    return book && { ...book, areaIds: book.areas.map(({ areaId }) => areaId) };
  },
};

export const findItem = (
  db: Prisma.TransactionClient,
  itemType: ItemType,
  where: { id: string; userId: string },
): Promise<Values | null> => finders[itemType](db, where);
