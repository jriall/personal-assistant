import { joinPages, nextOffset, PAGE_SIZE } from '@personal-assistant/shared';
import {
  hashKey,
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
  type UseQueryOptions,
} from '@tanstack/react-query';
import { useState } from 'react';
import type { Pages } from '@/lib/api';

/** A copy of a list that was loaded ahead, all at once. */
export type SavedList<Item> = {
  items: Item[];
  updatedAt: number;
  /** True if some items are missing, so that it is only a last resort. */
  isPartial?: boolean;
};

/** Reads a list that is loaded ahead, without asking for it again. */
export function useSavedList<Item>(
  options: UseQueryOptions<Item[], Error, Item[], (string | object)[]>,
): SavedList<Item> | undefined {
  const { data, dataUpdatedAt } = useQuery({ ...options, enabled: false });
  return data && { items: data, updatedAt: dataUpdatedAt };
}

/**
 * A list that loads a page at a time. When a page cannot be loaded, the rest of
 * the list comes from the saved copy, if there is one.
 */
export function usePagedList<Item extends { id: string }>(
  { queryKey, list }: Pages<Item>,
  saved?: SavedList<Item>,
) {
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const key = hashKey(queryKey);
  // How much of the saved copy was asked for. A new filter or sort starts again.
  const [revealed, setRevealed] = useState({ key, count: 0 });
  const revealedCount = revealed.key === key ? revealed.count : 0;

  const paged = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam, client }) =>
      list(
        { limit: PAGE_SIZE, offset: pageParam },
        client.getQueryData(queryKey) !== undefined,
      ),
    initialPageParam: 0,
    getNextPageParam: (_, pages) => nextOffset(pages),
    select: ({ pages }) => joinPages(pages),
    // Keeps the list in place while a new filter or order loads.
    placeholderData: keepPreviousData,
  });

  const loaded = paged.isPlaceholderData ? undefined : paged.data;
  const loadedCount = loaded?.items.length ?? 0;
  const copy = saved?.isPartial && paged.data ? undefined : saved;
  // The copy is refreshed after every change, even while this list is closed, so
  // it can be the newer one until the list has been refreshed.
  const isOutOfDate =
    copy !== undefined &&
    (paged.error !== null || !paged.isFetchedAfterMount) &&
    copy.updatedAt > paged.dataUpdatedAt;
  const isCopy =
    copy !== undefined &&
    (!loaded || isOutOfDate || revealedCount > loadedCount);
  const count = Math.max(PAGE_SIZE, loadedCount, revealedCount);
  const shown = isCopy
    ? {
        items: copy.items.slice(0, count),
        total: copy.items.length,
        hasMore: copy.items.length > count,
      }
    : paged.data;

  // Which filter and sort the items on screen are for. It changes when the new
  // items arrive, not when they are asked for.
  const [shownKey, setShownKey] = useState(key);
  if (shownKey !== key && (isCopy || !paged.isPlaceholderData))
    setShownKey(key);

  async function loadMore() {
    if (isLoadingMore) return;
    const wanted = (shown?.items.length ?? 0) + PAGE_SIZE;
    const reveal = () => setRevealed({ key, count: wanted });
    // There is no connection, so do not make the user wait to find out again.
    if (copy && paged.error) return reveal();
    setIsLoadingMore(true);
    // Loading a page would cancel a refresh, which may be fetching a change.
    if (paged.isFetching) await paged.refetch({ cancelRefetch: false });
    let result;
    do result = await paged.fetchNextPage();
    while (
      // More than one is needed after showing some of the copy.
      !result.error &&
      result.data?.hasMore &&
      result.data.items.length < wanted
    );
    if (copy && result.error) reveal();
    setIsLoadingMore(false);
  }

  const couldNotLoadMore = !isCopy && paged.isFetchNextPageError;
  return {
    /** Undefined until something can be shown. */
    data: shown,
    /** Give this to the rows as a `key`, so that only changes are animated. */
    shownKey,
    isPartial: isCopy && copy.isPartial === true,
    dataUpdatedAt: isCopy ? copy.updatedAt : paged.dataUpdatedAt,
    /** Why the list could not be loaded or refreshed. */
    error: couldNotLoadMore ? null : paged.error,
    loadMoreError: couldNotLoadMore ? paged.error : null,
    isFetching: paged.isFetching,
    refetch: paged.refetch,
    isLoadingMore,
    loadMore,
  };
}

export type PagedList<Item extends { id: string }> = ReturnType<
  typeof usePagedList<Item>
>;
