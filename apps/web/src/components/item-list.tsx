'use client';

import type {
  Page,
  Paging,
  Sort,
  SortChoice,
} from '@personal-assistant/shared';
import type { ReactNode } from 'react';
import { ListSkeleton } from '@/components/list-page';
import { LoadError } from '@/components/load-error';
import { LoadMore } from '@/components/load-more';
import { Ship } from '@/components/ship';
import { SortMenu } from '@/components/sort-menu';
import { useKeepFocus } from '@/hooks/use-keep-focus';
import { usePagedList } from '@/hooks/use-paged-list';
import { defaultSortParams, useSort, type SortParams } from '@/hooks/use-sort';
import { cn } from '@/lib/utils';

export type ItemListName =
  | 'tasks'
  | 'recurring tasks'
  | 'projects'
  | 'areas'
  | 'books'
  | 'notes'
  | 'birthdays';

/** Loads a list a page at a time, in the order that the address says. */
export function useItemList<Item extends { id: string }, Key extends string>({
  queryKey,
  list,
  sortChoices,
  sortParams = defaultSortParams,
}: {
  /** Says which items to list. The sort is added to it. */
  queryKey: [string, object];
  /** Asks the API for a page of the items, in order. */
  list: (options: Sort<Key> & Paging) => Promise<Page<Item>>;
  sortChoices: SortChoice<Key>[];
  /** Needed when a page has more than one list. */
  sortParams?: SortParams;
}) {
  const sorting = useSort(
    sortChoices.map(({ sortKey }) => sortKey),
    sortParams,
  );
  const { sort } = sorting;
  const paged = usePagedList([...queryKey, sort], (paging) =>
    list({ ...sort, ...paging }),
  );
  return { ...sorting, sortChoices, paged };
}

/**
 * What is around the items of a list, however they are shown: the sort, what to
 * say while it is empty, and the button to load more.
 */
export function ItemList<Item extends { id: string }, Key extends string>({
  name,
  list: { paged, sort, sortChoices, changeSort },
  empty,
  isPlainWhenEmpty = false,
  hasHeadings = false,
  children,
}: {
  /** What the list holds. */
  name: ItemListName;
  list: ReturnType<typeof useItemList<Item, Key>>;
  empty: string;
  /** For a list that is a small part of its page. */
  isPlainWhenEmpty?: boolean;
  /** Whether the headings of a table sort it, where there is room for one. */
  hasHeadings?: boolean;
  /** Only called when there are items. */
  children: (page: Page<Item>) => ReactNode;
}) {
  const { query } = paged;
  // A change can move the item being edited to another tab, and Load More goes
  // away at the end.
  const container = useKeepFocus(query.data);

  if (!query.data) {
    return query.error ? (
      <LoadError title={`Could not load your ${name}`} queries={[query]} />
    ) : (
      <ListSkeleton label={`Loading ${name}`} />
    );
  }
  return (
    <div {...container} className="animate-in outline-none fade-in-0">
      {query.data.items.length === 0 && isPlainWhenEmpty ? (
        <p className="text-sm text-muted-foreground">{empty}</p>
      ) : query.data.items.length === 0 ? (
        <div className="flex flex-col items-center gap-4 py-6 text-lg text-muted-foreground">
          <Ship />
          <p>{empty}</p>
        </div>
      ) : (
        <>
          {sortChoices.length > 0 && (
            <div
              className={cn(
                'flex justify-end border-b',
                // Without headings, only what can be seen to be in use.
                hasHeadings || !sort.sort ? 'wide:hidden' : 'wide:mb-6',
              )}
            >
              <SortMenu
                choices={sortChoices}
                sort={sort}
                onChange={changeSort}
              />
            </div>
          )}
          {children(query.data)}
        </>
      )}
      <LoadMore name={name} list={paged} />
    </div>
  );
}
