import type {
  CreateTask,
  Task,
  UpdateTask,
} from '@personal-assistant/api-client';
import type { TaskFieldValues } from '@/components/task-fields';
import { createTask, updateTask } from './api';
import { valuesBeforeMove, type ItemChange } from './item-changes';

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

/** Changes a task from a list, where a tap in the wrong place is easy. */
export const updateWithUndo = (
  task: Task,
  changes: Partial<TaskFieldValues>,
  property: string,
): ItemChange => ({
  ...update(task.id, changes, property),
  undo: update(
    task.id,
    valuesBeforeMove<TaskFieldValues>(task, changes),
    property,
  ),
});
