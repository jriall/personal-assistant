import {
  errorMessage,
  failureMessage,
  successMessage,
} from '@personal-assistant/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ItemChange } from '@/lib/item-changes';
import { showToast } from '@/lib/toast';

/** Changes an item, reports the result in a toast, and refreshes the lists. */
export function useItemChange() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ run }: ItemChange) => run(),
    onSuccess: (_, { change, undo }) => {
      showToast({ title: successMessage(change), undo });
      // Stays pending until the lists are up to date, so that a row does not
      // return to its old state before it moves.
      return queryClient.invalidateQueries({ queryKey: [`${change.item}s`] });
    },
    onError: (error, { change }) =>
      showToast({ title: failureMessage(change), reason: errorMessage(error) }),
  });
}
