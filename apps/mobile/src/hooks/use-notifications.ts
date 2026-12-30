import { fromDate, type Change } from '@personal-assistant/shared';
import {
  useIsMutating,
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { useToday } from '@/hooks/use-today';
import {
  addNotificationTask,
  dismissNotifications,
  notificationsQuery,
} from '@/lib/api';
import { affectedLists } from '@/lib/item-changes';
import { isFromThisRun } from '@/lib/saved-lists';
import { showFailure, showToast } from '@/lib/toast';

/** The first part of the key of every change that dismisses notifications. */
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
    /**
     * Whether they can be dismissed, or have their task added. False for a saved
     * copy, which may be out of date.
     */
    canChange: isFromThisRun(dataUpdatedAt),
  };
}

/** Whether any are being dismissed, and could still come back. */
export const useIsDismissing = () => useIsMutating({ mutationKey }) > 0;

/** What every change that dismisses notifications does to the list of them. */
const removal = (
  queryClient: QueryClient,
  /** Words the message shown if it fails. */
  toChange: (ids: string[]) => Change,
) => ({
  // A refresh that has already started could still include them.
  onMutate: () => queryClient.cancelQueries({ queryKey }),
  onSuccess: (_: unknown, ids: string[]) => {
    queryClient.setQueryData(
      queryKey,
      (saved) => saved?.filter(({ id }) => !ids.includes(id)),
      // The rest are still worded for the day they were loaded.
      { updatedAt: queryClient.getQueryState(queryKey)?.dataUpdatedAt },
    );
  },
  onError: (error: Error, ids: string[]) => showFailure(toChange(ids), error),
  onSettled: () => {
    void queryClient.invalidateQueries({ queryKey });
  },
});

/**
 * Dismisses notifications by ID. They are hidden while this is pending, so if it
 * fails, only they return, whatever else has been dismissed since.
 */
export function useDismissNotifications() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey,
    mutationFn: dismissNotifications,
    ...removal(queryClient, ({ length }) => ({
      verb: 'dismiss',
      item: length === 1 ? 'notification' : 'notifications',
    })),
  });
}

/** Adds the task that a notification suggests, which also dismisses it. */
export function useAddNotificationTask() {
  const queryClient = useQueryClient();
  const change: Change = { verb: 'create', item: 'task' };
  const { onSuccess, ...rest } = removal(queryClient, () => change);
  return useMutation({
    mutationKey: [...mutationKey, 'task'],
    // An array, because `useNotifications` reads the IDs of all of these.
    mutationFn: ([id]: [string]) => addNotificationTask(id),
    ...rest,
    onSuccess: (task, ids) => {
      onSuccess(task, ids);
      // The card goes just as it does when it is dismissed, and most lists do
      // not show the task.
      showToast({ notice: { text: `Added “${task.title}” to your tasks` } });
      for (const name of affectedLists(change)) {
        void queryClient.invalidateQueries({ queryKey: [name] });
      }
    },
  });
}
