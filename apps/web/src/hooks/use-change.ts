import type { Change } from '@personal-assistant/shared';
import {
  mutationOptions,
  useMutation,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { notifyFailure, notifySuccess } from '@/lib/notify';

type Affected = (
  | 'tasks'
  | 'recurring-tasks'
  | 'projects'
  | 'areas'
  | 'books'
  | 'notes'
  | 'birthdays'
  | 'sessions'
)[];

/** Adds to the toast of a change that worked, without delaying it. */
type FollowUp<Result, Variables> = (
  toastId: string,
  result: Result,
  variables: Variables,
) => Promise<void>;

/** The change of `useChange`, for making one outside a component. */
export const changeOptions = <Result, Variables = void>(
  queryClient: QueryClient,
  change: Change,
  affects: Affected,
  mutationFn: (variables: Variables) => Promise<Result>,
  followUp?: FollowUp<Result, Variables>,
) =>
  mutationOptions({
    mutationFn,
    onSuccess: (result: Result, variables: Variables) => {
      const toastId = notifySuccess(change);
      // Failing here only leaves the extra detail out. The change was made.
      void followUp?.(toastId, result, variables).catch(() => undefined);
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

/** Makes a change, reports the result in a toast, and refreshes `affects`. */
export const useChange = <Result, Variables = void>(
  change: Change,
  affects: Affected,
  mutationFn: (variables: Variables) => Promise<Result>,
  followUp?: FollowUp<Result, Variables>,
) =>
  useMutation(
    changeOptions(useQueryClient(), change, affects, mutationFn, followUp),
  );

/** The value being saved, or the saved one. A failure returns to the latter. */
export function currentValue<Item, Field extends keyof Item>(
  save: { isPending: boolean; variables?: Partial<Item> },
  item: Item,
  field: Field,
): Item[Field] {
  const pending = save.isPending ? save.variables?.[field] : undefined;
  return pending === undefined ? item[field] : pending;
}
