import type { Area, Book, Project, Task } from '@personal-assistant/api-client';
import type { Change } from '@personal-assistant/shared';
import {
  archiveArea,
  archiveBook,
  archiveProject,
  archiveTask,
  restoreArea,
  restoreBook,
  restoreProject,
  restoreTask,
} from './api';

/** Something to do to a task, project, area or book, and how to undo it. */
export type ItemChange = {
  /** Words the message shown afterwards, and says which lists to refresh. */
  change: Change;
  run: () => Promise<Task | Project | Area | Book>;
  undo?: ItemChange;
};

/** The first part of the key of every query that a change makes out of date. */
export function affectedLists({ verb, item }: Change): string[] {
  const own = `${item}s`;
  if (verb !== 'update') return [own];
  // A task takes its project's area, and lists can be sorted by these names. The
  // areas of a book are in order of name.
  if (item === 'project') return [own, 'tasks'];
  if (item === 'area') return [own, 'projects', 'tasks', 'books'];
  return [own];
}

const requests = {
  task: { archive: archiveTask, restore: restoreTask },
  project: { archive: archiveProject, restore: restoreProject },
  area: { archive: archiveArea, restore: restoreArea },
  book: { archive: archiveBook, restore: restoreBook },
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
