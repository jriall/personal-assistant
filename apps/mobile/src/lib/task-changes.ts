import type { Task } from '@personal-assistant/api-client';
import type { Change } from '@personal-assistant/shared';
import { archiveTask, restoreTask, updateTask } from './api';

/** Something to do to a task, and how to undo it. */
export type TaskChange = {
  /** Words the message shown afterwards. */
  change: Change;
  run: () => Promise<Task>;
  undo?: TaskChange;
};

const setStatus = (task: Task, status: Task['status']): TaskChange => ({
  change: { verb: 'update', item: 'task', property: 'status' },
  run: () => updateTask(task.id, { status }),
});

const archive = (task: Task): TaskChange => ({
  change: { verb: 'archive', item: 'task' },
  run: () => archiveTask(task.id),
});

const restore = (task: Task): TaskChange => ({
  change: { verb: 'restore', item: 'task' },
  run: () => restoreTask(task.id),
});

/** Marks a task done, or a finished one not started. */
export const toggleDone = (task: Task): TaskChange => ({
  ...setStatus(task, task.completedAt === null ? 'done' : 'not_started'),
  undo: setStatus(task, task.status),
});

/** Archives an active task, or restores an archived one. */
export const archiveOrRestore = (task: Task): TaskChange =>
  task.archivedAt === null
    ? { ...archive(task), undo: restore(task) }
    : { ...restore(task), undo: archive(task) };
