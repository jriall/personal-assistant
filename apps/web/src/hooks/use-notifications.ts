import type { Notification } from '@personal-assistant/api-client';
import {
  useIsMutating,
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useToday } from '@/hooks/use-today';
import { dismissNotifications, listNotifications } from '@/lib/api';
import { notifyFailure } from '@/lib/notify';

const queryKey = ['notifications'];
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

/**
 * Dismisses notifications by their IDs. Unlike `useChange`, it says nothing when
 * it works, because the cards have already gone.
 */
export function useDismissNotifications() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey,
    mutationFn: dismissNotifications,
    // It would still have the cards that are being dismissed.
    onMutate: () => queryClient.cancelQueries({ queryKey }),
    onSuccess: (_, ids) => {
      queryClient.setQueriesData<Notification[]>(
        { queryKey },
        (notifications) => notifications?.filter(({ id }) => !ids.includes(id)),
      );
    },
    onError: (error, { length }) =>
      notifyFailure(
        {
          verb: 'dismiss',
          item: length === 1 ? 'notification' : 'notifications',
        },
        error,
      ),
    // Also stops any refresh that started before this was saved. Nothing waits
    // for it.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey });
    },
  });
}
