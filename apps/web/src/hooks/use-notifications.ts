import type { Notification } from '@personal-assistant/api-client';
import type { Change } from '@personal-assistant/shared';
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
  listNotifications,
} from '@/lib/api';
import { notifyFailure, notifySuccess } from '@/lib/notify';

const queryKey = ['notifications'];
/** The first part of the key of every change that dismisses notifications. */
const mutationKey = ['dismiss-notifications'];

/**
 * What to show, the newest first. Leaves out what is being dismissed, which
 * comes back by itself if that fails. Several can be dismissed at once, so the
 * list is never put back as it was before one of them. Undefined until loaded.
 */
export function useNotifications(): Notification[] | undefined {
  const { data } = useQuery({
    // Their wording is only right on the day they were loaded.
    queryKey: [...queryKey, useToday()],
    queryFn: listNotifications,
  });
  const dismissing = useMutationState({
    filters: { mutationKey, status: 'pending' },
    select: ({ state }) => state.variables as string[],
  }).flat();
  return data?.filter(({ id }) => !dismissing.includes(id));
}

/** Whether any are being dismissed, and could still come back. */
export const useIsDismissing = () => useIsMutating({ mutationKey }) > 0;

/** What every change that dismisses notifications does to the list of them. */
const removal = (
  queryClient: QueryClient,
  /** Words the message shown if it fails. */
  toChange: (ids: string[]) => Change,
) => ({
  // It would still have the cards that are being dismissed.
  onMutate: () => queryClient.cancelQueries({ queryKey }),
  onSuccess: (_: unknown, ids: string[]) => {
    queryClient.setQueriesData<Notification[]>({ queryKey }, (notifications) =>
      notifications?.filter(({ id }) => !ids.includes(id)),
    );
  },
  onError: (error: Error, ids: string[]) => notifyFailure(toChange(ids), error),
  // Also stops any refresh that started before this was saved. Nothing waits
  // for it.
  onSettled: () => {
    void queryClient.invalidateQueries({ queryKey });
  },
});

/**
 * Dismisses notifications by their IDs. Unlike `useChange`, it says nothing when
 * it works, because the cards have already gone.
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
      // The card goes in the same way as when it is dismissed.
      notifySuccess(change);
      void queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
  });
}
