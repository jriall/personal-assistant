import type { Task, UpdateTask } from '@personal-assistant/api-client';
import { useChange } from '@/hooks/use-change';
import { archiveTask, createTask, restoreTask, updateTask } from '@/lib/api';

export const useCreateTask = () =>
  useChange({ verb: 'create', item: 'task' }, ['tasks'], createTask);

/** `property` names what is being changed, for the toast. */
export const useUpdateTask = (task: Task, property: string) =>
  useChange(
    { verb: 'update', item: 'task', property },
    // A recurring task shows its upcoming one, and finishing it shows the next.
    ['tasks', 'recurring-tasks'],
    (body: UpdateTask) => updateTask(task.id, body),
  );

/** Archives an active task, or restores an archived one. */
export function useArchiveOrRestoreTask(task: Task) {
  const isActive = task.archivedAt === null;
  return useChange(
    { verb: isActive ? 'archive' : 'restore', item: 'task' },
    ['tasks', 'recurring-tasks'],
    () => (isActive ? archiveTask : restoreTask)(task.id),
  );
}
