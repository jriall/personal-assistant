import type {
  Area,
  Book,
  Note,
  Project,
  Task,
} from '@personal-assistant/api-client';
import type { Change } from '@personal-assistant/shared';
import {
  archiveArea,
  archiveBook,
  archiveNote,
  archiveProject,
  archiveTask,
  restoreArea,
  restoreBook,
  restoreNote,
  restoreProject,
  restoreTask,
} from './api';

/** Something to do to an item, such as a task, and how to undo it. */
export type ItemChange = {
  /** Words the message shown afterwards, and says which lists to refresh. */
  change: Change;
  run: () => Promise<Task | Project | Area | Book | Note>;
  undo?: ItemChange;
};

/** The first part of the key of every query that a change makes out of date. */
export const affectedLists = (change: Change): string[] => [
  ...changedLists(change),
  // Search results stay open under the item, and can show any part of it.
  'search',
];

function changedLists({ verb, item, property }: Change): string[] {
  const own = `${item}s`;
  // Other lists do not show the description, which saves often while typing.
  if (verb !== 'update' || property === 'description') return [own];
  // Tasks and notes take their project's area, and lists can be sorted by these
  // names. The areas of a book are in order of name.
  if (item === 'project') return [own, 'tasks', 'notes'];
  if (item === 'area') return [own, 'projects', 'tasks', 'books', 'notes'];
  return [own];
}

const requests = {
  task: { archive: archiveTask, restore: restoreTask },
  project: { archive: archiveProject, restore: restoreProject },
  area: { archive: archiveArea, restore: restoreArea },
  book: { archive: archiveBook, restore: restoreBook },
  note: { archive: archiveNote, restore: restoreNote },
};

/** Archives an active item, or restores an archived one. */
export function archiveOrRestore(
  item: keyof typeof requests,
  { id, archivedAt }: { id: string; archivedAt: string | null },
): ItemChange {
  const step = (verb: 'archive' | 'restore'): ItemChange => ({
    change: { verb, item },
    run: () => requests[item][verb](id),
  });
  return archivedAt === null
    ? { ...step('archive'), undo: step('restore') }
    : { ...step('restore'), undo: step('archive') };
}
