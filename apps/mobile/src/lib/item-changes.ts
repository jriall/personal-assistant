import type { Area, Project, Task } from '@personal-assistant/api-client';
import type { Change } from '@personal-assistant/shared';
import {
  archiveArea,
  archiveProject,
  archiveTask,
  restoreArea,
  restoreProject,
  restoreTask,
} from './api';

/** Something to do to a task, project or area, and how to undo it. */
export type ItemChange = {
  /** Words the message shown afterwards, and says which lists to refresh. */
  change: Change;
  run: () => Promise<Task | Project | Area>;
  undo?: ItemChange;
};

const requests = {
  task: { archive: archiveTask, restore: restoreTask },
  project: { archive: archiveProject, restore: restoreProject },
  area: { archive: archiveArea, restore: restoreArea },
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
