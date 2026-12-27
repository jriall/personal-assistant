/** How many items a list on screen loads at a time. */
export const PAGE_SIZE = 25;

/** Part of a list, and how many items there are in all of it. */
export type Page<Item> = { items: Item[]; total: number };

/** Which part of a list to ask the API for. */
export type Paging = { limit: number; offset: number };

/** Where the next page starts, or undefined if everything has been loaded. */
export function nextOffset(pages: Page<unknown>[]) {
  const last = pages.at(-1);
  // An empty page means that items have gone since the last count.
  if (!last || last.items.length === 0) return undefined;
  const loaded = pages.reduce((sum, { items }) => sum + items.length, 0);
  return loaded < last.total ? loaded : undefined;
}

/** Everything loaded so far, as one list. */
export function joinPages<Item extends { id: string }>(pages: Page<Item>[]) {
  // An item appears twice if another device added one above it between pages.
  const byId = new Map(
    pages.flatMap(({ items }) => items).map((item) => [item.id, item]),
  );
  return {
    items: [...byId.values()],
    total: pages.at(-1)?.total ?? 0,
    hasMore: nextOffset(pages) !== undefined,
  };
}

/** "1 task" or "55 tasks" */
export const countLabel = (total: number, item: string) =>
  `${total.toLocaleString('en-GB')} ${total === 1 ? item : `${item}s`}`;
