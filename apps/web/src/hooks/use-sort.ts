import { useState } from 'react';

export type Sort<Key> = { sort?: Key; direction?: 'asc' | 'desc' };

/** Ascending, then descending, then back to the list's own order. */
export function useSort<Key extends string>() {
  const [sort, setSort] = useState<Sort<Key>>({});

  function changeSort(key: Key) {
    if (sort.sort !== key) setSort({ sort: key, direction: 'asc' });
    else if (sort.direction === 'asc') {
      setSort({ sort: key, direction: 'desc' });
    } else setSort({});
  }

  return { sort, changeSort };
}
