import type {
  CreateTask,
  Task,
  UpdateTask,
} from '@personal-assistant/api-client';
import { createTask, updateTask } from './api';
import type { ItemChange } from './item-changes';

export const create = (body: CreateTask): ItemChange => ({
  change: { verb: 'create', item: 'task' },
  run: () => createTask(body),
});

/** `property` names what is being changed, for the message. */
export const update = (
  id: string,
  body: UpdateTask,
  property: string,
): ItemChange => ({
  change: { verb: 'update', item: 'task', property },
  run: () => updateTask(id, body),
});

const setStatus = (task: Task, status: Task['status']): ItemChange =>
  update(task.id, { status }, 'status');

/** Marks a task done, or a finished one not started. */
export const toggleDone = (task: Task): ItemChange => ({
  ...setStatus(task, task.completedAt === null ? 'done' : 'not_started'),
  undo: setStatus(task, task.status),
});
