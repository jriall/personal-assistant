import type { Task, UpdateTask } from '@personal-assistant/api-client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { archiveTask, createTask, restoreTask, updateTask } from '@/lib/api';
import { notifyFailure, notifySuccess } from '@/lib/notify';

type Change = Parameters<typeof notifySuccess>[0];

/** Reports the result in a toast, and refreshes every task on show. */
function useTaskMutation<Variables>(
  change: Change,
  mutationFn: (variables: Variables) => Promise<Task>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      notifySuccess(change);
      // Stays pending until the lists are up to date, so that a cell can show
      // its new value without flashing the old one.
      return queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
    onError: (error) => notifyFailure(change, error),
  });
}

export const useCreateTask = () =>
  useTaskMutation({ verb: 'create', item: 'task' }, createTask);

/** `property` names what is being changed, for the toast. */
export const useUpdateTask = (task: Task, property: string) =>
  useTaskMutation(
    { verb: 'update', item: 'task', property },
    (body: UpdateTask) => updateTask(task.id, body),
  );

/** Archives an active task, or restores an archived one. */
export function useArchiveOrRestoreTask(task: Task) {
  const isActive = task.archivedAt === null;
  return useTaskMutation(
    { verb: isActive ? 'archive' : 'restore', item: 'task' },
    () => (isActive ? archiveTask : restoreTask)(task.id),
  );
}
