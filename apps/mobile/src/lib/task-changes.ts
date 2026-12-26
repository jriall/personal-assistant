import type { Task } from '@personal-assistant/api-client';
import { updateTask } from './api';
import type { ItemChange } from './item-changes';

const setStatus = (task: Task, status: Task['status']): ItemChange => ({
  change: { verb: 'update', item: 'task', property: 'status' },
  run: () => updateTask(task.id, { status }),
});

/** Marks a task done, or a finished one not started. */
export const toggleDone = (task: Task): ItemChange => ({
  ...setStatus(task, task.completedAt === null ? 'done' : 'not_started'),
  undo: setStatus(task, task.status),
});
