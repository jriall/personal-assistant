import { useEffect, useState } from 'react';

const NONE: string[] = [];
/** Long enough for a row to have started to appear. */
const FORGET_AFTER = 500;

/** The items that have just joined a list, which should fade in. */
export function useNewIds(
  /** Undefined until they have loaded. */
  items: { id: string }[] | undefined,
  /** Which filter and sort they are for. Different ones are not new. */
  shownKey: string,
) {
  // Compared by their IDs, because a saved copy is a new array each time.
  const ids = items?.map(({ id }) => id);
  const [before, setBefore] = useState({ ids, shownKey, newIds: NONE });
  if (before.shownKey !== shownKey || before.ids?.join() !== ids?.join()) {
    const isSameList = before.shownKey === shownKey;
    setBefore({
      ids,
      shownKey,
      newIds:
        isSameList && before.ids && ids ? findNewIds(before.ids, ids) : NONE,
    });
  }

  const { newIds } = before;
  // Otherwise a new row further down would fade in whenever it is scrolled to.
  useEffect(() => {
    if (newIds.length === 0) return;
    const timer = setTimeout(
      () => setBefore((current) => ({ ...current, newIds: NONE })),
      FORGET_AFTER,
    );
    return () => clearTimeout(timer);
  }, [newIds]);

  return newIds;
}

/** Leaves out the next page of a list, which only adds several to the end. */
export function findNewIds(before: string[], after: string[]) {
  const added = after.filter((id) => !before.includes(id));
  const isNextPage =
    before.length > 0 &&
    added.length > 1 &&
    before.every((id, index) => id === after[index]);
  return isNextPage ? NONE : added;
}
