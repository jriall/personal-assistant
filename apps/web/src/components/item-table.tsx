'use client';

import {
  countLabel,
  type Page,
  type Paging,
  type Sort,
} from '@personal-assistant/shared';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  FileTextIcon,
  RepeatIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, type MouseEvent, type ReactNode } from 'react';
import { Ship } from '@/components/ship';
import { ListSkeleton } from '@/components/list-page';
import { LoadError } from '@/components/load-error';
import { LoadMore } from '@/components/load-more';
import { buttonVariants } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useKeepFocus } from '@/hooks/use-keep-focus';
import { usePagedList } from '@/hooks/use-paged-list';
import { useSlideRows } from '@/hooks/use-slide-rows';
import { defaultSortParams, useSort, type SortParams } from '@/hooks/use-sort';
import { cn } from '@/lib/utils';

const ariaSort = { asc: 'ascending', desc: 'descending' } as const;

export type Column<Key> = {
  label: string;
  /** Leave out if the list cannot be sorted by this. */
  sortKey?: Key;
  /** A fixed width, so that editing never moves the other columns. */
  width?: string;
};

/** A list of items, such as tasks, that are edited in place. */
export function ItemTable<Item extends { id: string }, Key extends string>({
  name,
  queryKey,
  list,
  columns,
  sortParams = defaultSortParams,
  actions = 'Open or archive',
  empty,
  isPlainWhenEmpty = false,
  children,
}: {
  /** What the list holds. */
  name:
    | 'tasks'
    | 'recurring tasks'
    | 'projects'
    | 'areas'
    | 'books'
    | 'notes'
    | 'birthdays';
  /** Says which items to list. The sort is added to it. */
  queryKey: [string, object];
  /** Asks the API for a page of the items, in order. */
  list: (options: Sort<Key> & Paging) => Promise<Page<Item>>;
  /** One without a width takes the space that is left. */
  columns: Column<Key>[];
  /** Needed when a page has more than one table. */
  sortParams?: SortParams;
  /** Names the column of buttons for screen readers. */
  actions?: string;
  empty: string;
  /** For a list that is a small part of its page. */
  isPlainWhenEmpty?: boolean;
  children: (item: Item) => ReactNode;
}) {
  const { sort, changeSort } = useSort(
    columns.flatMap(({ sortKey }) => sortKey ?? []),
    sortParams,
  );
  const paged = usePagedList([...queryKey, sort], (paging) =>
    list({ ...sort, ...paging }),
  );
  const { query } = paged;
  // A change can move the item being edited to another tab, and Load More goes
  // away at the end.
  const container = useKeepFocus(query.data);
  const body = useSlideRows(query.data, paged.shownKey);

  if (!query.data) {
    return query.error ? (
      <LoadError title={`Could not load your ${name}`} queries={[query]} />
    ) : (
      <ListSkeleton label={`Loading ${name}`} />
    );
  }
  const { items, total } = query.data;
  return (
    <div {...container} className="outline-none">
      {items.length === 0 && isPlainWhenEmpty ? (
        <p className="text-sm text-muted-foreground">{empty}</p>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center gap-4 py-6 text-lg text-muted-foreground">
          <Ship />
          <p>{empty}</p>
        </div>
      ) : (
        <Table
          // The lines belong to the cells, because the table would otherwise
          // draw them itself and leave them behind when a row slides.
          className="min-w-5xl table-fixed border-separate border-spacing-0 [&_tbody_tr:last-child_td]:border-b-0 [&_td]:border-b [&_th]:border-b"
        >
          <TableHeader>
            <TableRow>
              {columns.map(({ label, sortKey, width }) => {
                if (!sortKey) {
                  return (
                    <TableHead key={label} className={width}>
                      {label}
                    </TableHead>
                  );
                }
                const direction =
                  sort.sort === sortKey ? sort.direction : undefined;
                return (
                  <TableHead
                    key={label}
                    aria-sort={direction && ariaSort[direction]}
                    className={width}
                  >
                    <button
                      type="button"
                      className="-mx-1.5 inline-flex items-center gap-1 rounded-md px-1.5 py-1 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                      onClick={() => changeSort(sortKey)}
                    >
                      {label}
                      {direction === 'asc' && (
                        <ArrowUpIcon className="size-3.5" />
                      )}
                      {direction === 'desc' && (
                        <ArrowDownIcon className="size-3.5" />
                      )}
                    </button>
                  </TableHead>
                );
              })}
              <TableHead className="w-26">
                <span className="sr-only">{actions}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody ref={body}>{items.map(children)}</TableBody>
          <TableCaption className="px-2 text-left">
            {countLabel(total, name.slice(0, -1))}
          </TableCaption>
        </Table>
      )}
      <LoadMore name={name} list={paged} />
    </div>
  );
}

/** A row that opens its item when its white space is clicked. */
export function ItemRow({
  name,
  description,
  repeats,
  address,
  cells,
  archiveButton,
}: {
  name: string;
  /** Marked with an icon in the first cell, if there is one. */
  description: string | null;
  /** How often it repeats, which also has an icon. */
  repeats?: string;
  address: string;
  /** In the same order as the table's columns. */
  cells: ReactNode[];
  archiveButton: ReactNode;
}) {
  const router = useRouter();
  const wasEditing = useRef(false);
  const hasDescription = !!description?.trim();

  function openFromWhiteSpace({ target, currentTarget }: MouseEvent) {
    // React also reports clicks in this row's dropdowns, which are elsewhere on
    // the page.
    const isInRow = target instanceof Element && currentTarget.contains(target);
    if (!isInRow || target.closest('button, input, a')) return;
    // Clicking away from a field only finishes editing it.
    if (!wasEditing.current) router.push(address);
  }

  return (
    <TableRow
      className="cursor-pointer hover:bg-muted has-aria-expanded:bg-muted"
      onPointerDown={() => {
        wasEditing.current = document.activeElement instanceof HTMLInputElement;
      }}
      onClick={openFromWhiteSpace}
    >
      {cells.map((cell, index) => (
        <TableCell key={index} className="py-3 first:whitespace-normal">
          {index === 0 && (hasDescription || repeats) ? (
            <div className="flex gap-2">
              {/* Level with the first line of a long title. */}
              <span className="mt-1 flex h-lh shrink-0 items-center gap-1 text-muted-foreground">
                {hasDescription && (
                  <FileTextIcon
                    role="img"
                    aria-label="Has a description"
                    className="size-4"
                  />
                )}
                {repeats && (
                  <span role="img" aria-label={repeats} title={repeats}>
                    <RepeatIcon aria-hidden className="size-4" />
                  </span>
                )}
              </span>
              <div className="min-w-0 flex-1">{cell}</div>
            </div>
          ) : (
            cell
          )}
        </TableCell>
      ))}
      <TableCell>
        <div className="flex items-center justify-end gap-1">
          {/* White space cannot be reached by keyboard. */}
          <Link
            href={address}
            // One for every row would be a lot of requests.
            prefetch={false}
            aria-label={`Open ${name}`}
            className={cn(
              buttonVariants({ variant: 'outline', size: 'sm' }),
              'sr-only focus:not-sr-only focus:px-2.5',
            )}
          >
            Open
          </Link>
          {archiveButton}
        </div>
      </TableCell>
    </TableRow>
  );
}
