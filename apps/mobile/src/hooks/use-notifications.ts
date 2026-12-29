import { fromDate } from '@personal-assistant/shared';
import {
  useIsMutating,
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useToday } from '@/hooks/use-today';
import { dismissNotifications, notificationsQuery } from '@/lib/api';
import { isFromThisRun } from '@/lib/saved-lists';
import { showFailure } from '@/lib/toast';

const mutationKey = ['dismiss-notifications'];
const { queryKey } = notificationsQuery;

/** Notifications to show, without those that are being dismissed. */
export function useNotifications() {
  const today = useToday();
  const { data = [], dataUpdatedAt } = useQuery(notificationsQuery);
  const dismissing = useMutationState({
    filters: { mutationKey, status: 'pending' },
    select: ({ state }) => state.variables as string[],
  }).flat();
  // "Today" and the ages in them are only right on the day they were loaded.
  const isCurrent = fromDate(new Date(dataUpdatedAt)) === today;
  return {
    notifications: isCurrent
      ? data.filter(({ id }) => !dismissing.includes(id))
      : [],
    /** False for a saved copy, which may be out of date. */
    canDismiss: isFromThisRun(dataUpdatedAt),
  };
}

/** Whether any are being dismissed, and could still come back. */
export const useIsDismissing = () => useIsMutating({ mutationKey }) > 0;

/**
 * Dismisses notifications by ID. They are hidden while this is pending, so if it
 * fails, only they return, whatever else has been dismissed since.
 */
export function useDismissNotifications() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey,
    mutationFn: dismissNotifications,
    // A refresh that has already started could still include them.
    onMutate: () => queryClient.cancelQueries({ queryKey }),
    onSuccess: (_, ids) => {
      queryClient.setQueryData(
        queryKey,
        (saved) => saved?.filter(({ id }) => !ids.includes(id)),
        // The rest are still worded for the day they were loaded.
        { updatedAt: queryClient.getQueryState(queryKey)?.dataUpdatedAt },
      );
    },
    onError: (error, ids) =>
      showFailure(
        {
          verb: 'dismiss',
          item: ids.length === 1 ? 'notification' : 'notifications',
        },
        error,
      ),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey });
    },
  });
}
