import { useSearchParams } from 'next/navigation';

export type Sort<Key> = { sort?: Key; direction?: 'asc' | 'desc' };

/** Where the address keeps the sort of one table. */
export type SortParams = { sort: string; direction: string };

export const defaultSortParams: SortParams = {
  sort: 'sort',
  direction: 'direction',
};

/**
 * The sort of a table, which is kept only in the address. Choosing a column
 * goes from ascending to descending, then back to the list's own order.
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

  function changeSort(newKey: Key) {
    const next = new URLSearchParams(params);
    next.delete(names.sort);
    next.delete(names.direction);
    if (sort.sort !== newKey) next.set(names.sort, newKey);
    else if (sort.direction === 'asc') {
      next.set(names.sort, newKey);
      next.set(names.direction, 'desc');
    }
    // Replaces the address, so that going back skips changes of order. The
    // router would also ask the server for the page again.
    window.history.replaceState(
      null,
      '',
      next.size > 0 ? `?${next}` : window.location.pathname,
    );
  }

  return { sort, changeSort };
}
