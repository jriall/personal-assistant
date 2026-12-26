import { successMessage } from '@personal-assistant/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { taskQuery } from '@/lib/api';
import type { TaskChange } from '@/lib/task-changes';
import { showFailure, showToast } from '@/lib/toast';

/** Changes a task, reports the result in a toast, and refreshes the lists. */
export function useTaskChange() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ run }: TaskChange) => run(),
    onSuccess: (task, { change, undo }) => {
      queryClient.setQueryData(taskQuery(task.id).queryKey, task);
      showToast({ title: successMessage(change), undo });
      // Stays pending until the lists are up to date, so that a row does not
      // return to its old state before it moves.
      return queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
    onError: (error, { change }) => showFailure(change, error),
  });
}
