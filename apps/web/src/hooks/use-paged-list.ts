import {
  joinPages,
  nextOffset,
  PAGE_SIZE,
  type Page,
  type Paging,
} from '@personal-assistant/shared';
import {
  hashKey,
  keepPreviousData,
  useInfiniteQuery,
} from '@tanstack/react-query';
import { useState } from 'react';

/**
 * A list that loads a page at a time. `list` is told whether some of it has
 * already been loaded.
 */
export function usePagedList<Item extends { id: string }>(
  queryKey: unknown[],
  list: (paging: Paging, isRefresh: boolean) => Promise<Page<Item>>,
) {
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const query = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam, client }) =>
      list(
        { limit: PAGE_SIZE, offset: pageParam },
        client.getQueryData(queryKey) !== undefined,
      ),
    initialPageParam: 0,
    getNextPageParam: (_, pages: Page<Item>[]) => nextOffset(pages),
    select: ({ pages }) => joinPages(pages),
    // Keeps the table, and keyboard focus, in place while a new order loads.
    placeholderData: keepPreviousData,
  });

  // Which filter and sort the items on screen are for. It changes when the new
  // items arrive, not when they are asked for.
  const key = hashKey(queryKey);
  const [shownKey, setShownKey] = useState(key);
  if (shownKey !== key && !query.isPlaceholderData) setShownKey(key);

  async function loadMore() {
    if (isLoadingMore) return;
    setIsLoadingMore(true);
    // Loading a page cancels a refresh, which may be fetching a change. Clicking
    // into the window starts one too, so wait for it instead of doing nothing.
    if (query.isFetching) await query.refetch({ cancelRefetch: false });
    await query.fetchNextPage();
    setIsLoadingMore(false);
  }

  return { query, shownKey, isLoadingMore, loadMore };
}
