import {
  errorMessage,
  failureMessage,
  successMessage,
} from '@personal-assistant/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { TaskChange } from '@/lib/task-changes';
import { showToast } from '@/lib/toast';

/** Changes a task, reports the result in a toast, and refreshes the lists. */
export function useTaskChange() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ run }: TaskChange) => run(),
    onSuccess: (_, { change, undo }) => {
      showToast({ title: successMessage(change), undo });
      // Stays pending until the lists are up to date, so that a row does not
      // return to its old state before it moves.
      return queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
    onError: (error, { change }) =>
      showToast({ title: failureMessage(change), reason: errorMessage(error) }),
  });
}
