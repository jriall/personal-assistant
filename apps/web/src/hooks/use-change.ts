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
  | 'habits'
  | 'sessions'
  | 'planta'
)[];

/** The opposite change, which must also return what the API changed with it. */
export type Undo = { change: Change; run: () => Promise<unknown> };

type Extras<Result, Variables> = {
  /** Adds to the toast of a change that worked, without delaying it. */
  followUp?: (
    toastId: string,
    result: Result,
    variables: Variables,
  ) => Promise<void>;
  /** Offered in the toast, unless it returns undefined. */
  undo?: (variables: Variables) => Undo | undefined;
};

/** The change of `useChange`, for making one outside a component. */
export const changeOptions = <Result, Variables = void>(
  queryClient: QueryClient,
  change: Change,
  affects: Affected,
  mutationFn: (variables: Variables) => Promise<Result>,
  { followUp, undo }: Extras<Result, Variables> = {},
) =>
  mutationOptions({
    mutationFn,
    // Worked out first, while the item still has its old values.
    onMutate: (variables: Variables) => undo?.(variables),
    onSuccess: (result: Result, variables: Variables, undoing) => {
      const toastId = notifySuccess(
        change,
        undoing &&
          (() =>
            runChange(
              queryClient,
              changeOptions(queryClient, undoing.change, affects, undoing.run),
            )),
      );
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

/** Makes a change from a toast, because the item's row may have gone. */
export const runChange = <Result>(
  queryClient: QueryClient,
  options: ReturnType<typeof changeOptions<Result>>,
) =>
  void queryClient
    .getMutationCache()
    .build(queryClient, options)
    .execute()
    // Already shown in a toast.
    .catch(() => undefined);

/** Makes a change, reports the result in a toast, and refreshes `affects`. */
export const useChange = <Result, Variables = void>(
  change: Change,
  affects: Affected,
  mutationFn: (variables: Variables) => Promise<Result>,
  extras?: Extras<Result, Variables>,
) =>
  useMutation(
    changeOptions(useQueryClient(), change, affects, mutationFn, extras),
  );

/** Archives an active item, which can be undone, or restores an archived one. */
export function useArchiveOrRestore<Result>(
  item: Change['item'],
  { id, archivedAt }: { id: string; archivedAt: string | null },
  affects: Affected,
  requests: Record<'archive' | 'restore', (id: string) => Promise<Result>>,
  {
    followUp,
    undo = () => requests.restore(id),
  }: {
    /** Only after archiving. */
    followUp?: Extras<Result, void>['followUp'];
    /** Needed when restoring would not return everything. */
    undo?: () => Promise<unknown>;
  } = {},
) {
  const verb = archivedAt === null ? 'archive' : 'restore';
  return useChange<Result>(
    { verb, item },
    affects,
    () => requests[verb](id),
    verb === 'archive'
      ? {
          followUp,
          undo: () => ({ change: { verb: 'restore', item }, run: undo }),
        }
      : undefined,
  );
}

/** The value being saved, or the saved one. A failure returns to the latter. */
export function currentValue<Item, Field extends keyof Item>(
  save: { isPending: boolean; variables?: Partial<Item> },
  item: Item,
  field: Field,
): Item[Field] {
  const pending = save.isPending ? save.variables?.[field] : undefined;
  return pending === undefined ? item[field] : pending;
}
