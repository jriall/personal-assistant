import { useMutation, useQueryClient } from '@tanstack/react-query';
import { affectedLists, type ItemChange } from '@/lib/item-changes';
import { hideToast, showFailure, showToast } from '@/lib/toast';

/**
 * Changes an item and refreshes the lists. Success has no message, because the
 * screen already shows it: there is only Undo, for changes that offer it.
 */
export function useItemChange() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ run }: ItemChange) => run(),
    onSuccess: (item, { change, undo }) => {
      // The screens of projects and areas read from the lists instead.
      if (['task', 'book', 'note'].includes(change.item)) {
        queryClient.setQueryData([`${change.item}s`, item.id], item);
      }
      if (undo) showToast({ undo });
      // An earlier error or Undo is out of date.
      else hideToast();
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
