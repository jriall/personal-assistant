import { useMutation, useQueryClient } from '@tanstack/react-query';
import { affectedLists, listName, type ItemChange } from '@/lib/item-changes';
import { addNotice, hideToast, showFailure, showToast } from '@/lib/toast';

/**
 * Changes an item and refreshes the lists. Success has no message, because the
 * screen already shows it: there is only Undo, for changes that offer it, and
 * what the screen cannot show, such as when a task is next due.
 */
export function useItemChange() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ run }: ItemChange) => run(),
    onSuccess: (item, { change, undo, followUp }) => {
      if (!item) {
        hideToast();
        return;
      }
      // The screens of the others read from the lists instead.
      if (['task', 'recurring task', 'book', 'note'].includes(change.item)) {
        queryClient.setQueryData([listName(change.item), item.id], item);
      }
      // Without Undo, this hides an earlier message, which is out of date.
      const shownAs = undo ? showToast({ undo }) : hideToast();
      // Failing here only leaves the extra detail out. The change was made.
      void followUp?.(item).then(
        (notice) => notice && addNotice(shownAs, notice),
        () => undefined,
      );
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
