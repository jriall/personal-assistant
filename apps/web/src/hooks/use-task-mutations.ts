import type { Task, UpdateTask } from '@personal-assistant/api-client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useChange } from '@/hooks/use-change';
import { archiveTask, createTask, restoreTask, updateTask } from '@/lib/api';
import { addNextToToast, skipOptions } from '@/lib/next-task';

export const useCreateTask = () =>
  useChange({ verb: 'create', item: 'task' }, ['tasks'], createTask);

/** `property` names what is being changed, for the toast. */
export function useUpdateTask(task: Task, property: string) {
  const queryClient = useQueryClient();
  return useChange(
    { verb: 'update', item: 'task', property },
    // A recurring task shows its upcoming one, and finishing it shows the next.
    ['tasks', 'recurring-tasks'],
    (body: UpdateTask) => updateTask(task.id, body),
    async (toastId, saved, { status, finishedOn }) => {
      // Correcting the day can move the next one.
      if (status || finishedOn) {
        await addNextToToast(queryClient, toastId, saved);
      }
    },
  );
}

/** Skips a task that belongs to a recurring task, which shows the next. */
export const useSkipTask = (task: Task) =>
  useMutation(skipOptions(useQueryClient(), task.id));

/** Archives an active task, or restores an archived one. */
export function useArchiveOrRestoreTask(task: Task) {
  const queryClient = useQueryClient();
  const isActive = task.archivedAt === null;
  return useChange(
    { verb: isActive ? 'archive' : 'restore', item: 'task' },
    ['tasks', 'recurring-tasks'],
    () => (isActive ? archiveTask : restoreTask)(task.id),
    async (toastId, saved) => {
      // Archiving an open one skips it. A finished one is only put away.
      if (isActive && !task.completedAt) {
        await addNextToToast(queryClient, toastId, saved);
      }
    },
  );
}
