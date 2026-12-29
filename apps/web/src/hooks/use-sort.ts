import type { Sort } from '@personal-assistant/shared';
import { useSearchParams } from 'next/navigation';

/** Where the address keeps the sort of one table. */
export type SortParams = { sort: string; direction: string };

export const defaultSortParams: SortParams = {
  sort: 'sort',
  direction: 'direction',
};

/**
 * Replaces the address, so that going back skips changes to how a table is
 * shown. The router would also ask the server for the page again.
 */
export const replaceParams = (params: URLSearchParams) =>
  window.history.replaceState(
    null,
    '',
    params.size > 0 ? `?${params}` : window.location.pathname,
  );

/**
 * The sort of a table, which is kept only in the address. Without one, it is in
 * the list's own order.
 */
export function useSort<Key extends string>(keys: Key[], names: SortParams) {
  const params = useSearchParams();

  // Anything in the address that is not a known column is ignored.
  const key = keys.find((candidate) => candidate === params.get(names.sort));
  const sort: Sort<Key> = key
    ? {
        sort: key,
        direction: params.get(names.direction) === 'desc' ? 'desc' : 'asc',
      }
    : {};

  function changeSort({ sort: newKey, direction }: Sort<Key>) {
    const next = new URLSearchParams(params);
    next.delete(names.sort);
    next.delete(names.direction);
    if (newKey) {
      next.set(names.sort, newKey);
      if (direction === 'desc') next.set(names.direction, 'desc');
    }
    replaceParams(next);
  }

  /** Goes from ascending to descending, then back to the list's own order. */
  function cycleSort(newKey: Key) {
    if (sort.sort !== newKey) changeSort({ sort: newKey });
    else if (sort.direction === 'asc') {
      changeSort({ sort: newKey, direction: 'desc' });
    } else changeSort({});
  }

  return { sort, changeSort, cycleSort };
}
