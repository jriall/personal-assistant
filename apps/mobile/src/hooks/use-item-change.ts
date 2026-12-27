import { successMessage } from '@personal-assistant/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { affectedLists, type ItemChange } from '@/lib/item-changes';
import { showFailure, showToast } from '@/lib/toast';

/** Changes an item, reports the result in a toast, and refreshes the lists. */
export function useItemChange() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ run }: ItemChange) => run(),
    onSuccess: (item, { change, undo }) => {
      // The screens of projects and areas read from the lists instead.
      if (change.item === 'task' || change.item === 'book') {
        queryClient.setQueryData([`${change.item}s`, item.id], item);
      }
      showToast({ title: successMessage(change), undo });
      // Stays pending until the lists are up to date, so that a row does not
      // return to its old state before it moves.
      return Promise.all(
        affectedLists(change).map((name) =>
          queryClient.invalidateQueries({ queryKey: [name] }),
        ),
      );
    },
    onError: (error, { change }) => showFailure(change, error),
  });
}
