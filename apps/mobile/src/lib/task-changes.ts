import type {
  CreateTask,
  Task,
  UpdateTask,
} from '@personal-assistant/api-client';
import type { Change } from '@personal-assistant/shared';
import { archiveTask, createTask, restoreTask, updateTask } from './api';

/** Something to do to a task, and how to undo it. */
export type TaskChange = {
  /** Words the message shown afterwards. */
  change: Change;
  run: () => Promise<Task>;
  undo?: TaskChange;
};

export const create = (body: CreateTask): TaskChange => ({
  change: { verb: 'create', item: 'task' },
  run: () => createTask(body),
});

/** `property` names what is being changed, for the message. */
export const update = (
  id: string,
  body: UpdateTask,
  property: string,
): TaskChange => ({
  change: { verb: 'update', item: 'task', property },
  run: () => updateTask(id, body),
});

const setStatus = (task: Task, status: Task['status']): TaskChange =>
  update(task.id, { status }, 'status');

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
