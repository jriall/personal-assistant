import type { Task, UpdateTask } from '@personal-assistant/api-client';
import type { QueryClient } from '@tanstack/react-query';
import type { TaskFieldValues } from '@/components/task-fields';
import { updateTask } from './api';
import { describeNextTask } from './notices';
import { valuesBeforeMove, type ItemChange } from './item-changes';
import { createOrKeep, type NewTask } from './waiting-tasks';

export const create = (
  queryClient: QueryClient,
  task: NewTask,
): ItemChange => ({
  change: { verb: 'create', item: 'task' },
  run: () => createOrKeep(queryClient, task),
});

/** `property` names what is being changed, for the message. */
export const update = (
  id: string,
  body: UpdateTask,
  property: string,
): ItemChange => ({
  change: { verb: 'update', item: 'task', property },
  run: () => updateTask(id, body),
  // Correcting the day can move the next one.
  followUp: body.status || body.finishedOn ? describeNextTask : undefined,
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
    {
      ...valuesBeforeMove<TaskFieldValues>(task, changes),
      // Otherwise finishing it again would say that it was today.
      ...(changes.status && task.finishedOn && { finishedOn: task.finishedOn }),
    },
    property,
  ),
});
