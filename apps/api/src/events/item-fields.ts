import type {
  Area,
  Book,
  Image,
  Note,
  Project,
  Task,
} from '../generated/prisma/client.js';

/**
 * What events keep of a field. Only the length of text is kept, because it is
 * what the user wrote.
 */
type Treatment = 'value' | 'date' | 'text' | 'ignored';

/**
 * Every column must be listed, so that nobody can add one without deciding
 * whether events should hold it. Events outlive the code, so do not rename a
 * field or change what it means: add another.
 */
export const itemFields = {
  task: {
    id: 'ignored',
    userId: 'ignored',
    title: 'text',
    description: 'text',
    action: 'value',
    status: 'value',
    priority: 'value',
    dueDate: 'date',
    projectId: 'value',
    areaId: 'value', // the one that applies, which may be the project's
    completedAt: 'value',
    archivedAt: 'value',
    createdAt: 'value',
    updatedAt: 'ignored',
  } satisfies Record<keyof Task, Treatment>,
  project: {
    id: 'ignored',
    userId: 'ignored',
    name: 'text',
    description: 'text',
    status: 'value',
    dueDate: 'date',
    areaId: 'value',
    archivedAt: 'value',
    createdAt: 'value',
    updatedAt: 'ignored',
  } satisfies Record<keyof Project, Treatment>,
  area: {
    id: 'ignored',
    userId: 'ignored',
    name: 'text',
    description: 'text',
    archivedAt: 'value',
    createdAt: 'value',
    updatedAt: 'ignored',
  } satisfies Record<keyof Area, Treatment>,
  book: {
    id: 'ignored',
    userId: 'ignored',
    title: 'text',
    author: 'text',
    description: 'text',
    status: 'value',
    rating: 'value',
    startDate: 'date',
    finishDate: 'date',
    areaIds: 'value',
    archivedAt: 'value',
    createdAt: 'value',
    updatedAt: 'ignored',
  } satisfies Record<keyof Book | 'areaIds', Treatment>,
  note: {
    id: 'ignored',
    userId: 'ignored',
    title: 'text',
    description: 'text',
    projectId: 'value',
    areaId: 'value', // the one that applies, which may be the project's
    archivedAt: 'value',
    createdAt: 'value',
    updatedAt: 'ignored',
  } satisfies Record<keyof Note, Treatment>,
  image: {
    id: 'ignored',
    userId: 'ignored',
    // Replaced by the two below.
    taskId: 'ignored',
    projectId: 'ignored',
    areaId: 'ignored',
    bookId: 'ignored',
    noteId: 'ignored',
    itemType: 'value',
    itemId: 'value',
    fileKey: 'ignored',
    width: 'value',
    height: 'value',
    sizeBytes: 'value',
    createdAt: 'value',
    deletedAt: 'value',
    filesDeletedAt: 'ignored',
  } satisfies Record<keyof Image | 'itemType' | 'itemId', Treatment>,
};

export type ItemType = keyof typeof itemFields;
