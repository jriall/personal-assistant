import type { Change } from '@personal-assistant/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { notifyFailure, notifySuccess } from '@/lib/notify';

/** Makes a change, reports the result in a toast, and refreshes `affects`. */
export function useChange<Result, Variables = void>(
  change: Change,
  affects: ('tasks' | 'projects' | 'areas' | 'sessions')[],
  mutationFn: (variables: Variables) => Promise<Result>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      notifySuccess(change);
      // Stays pending until the lists are up to date, so that a cell can show
      // its new value without flashing the old one.
      return Promise.all(
        affects.map((key) =>
          queryClient.invalidateQueries({ queryKey: [key] }),
        ),
      );
    },
    onError: (error) => notifyFailure(change, error),
  });
}
