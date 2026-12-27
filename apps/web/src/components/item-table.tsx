'use client';

import type { Sort } from '@personal-assistant/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ArrowDownIcon, ArrowUpIcon, FileTextIcon } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, type MouseEvent, type ReactNode } from 'react';
import { Ship } from '@/components/ship';
import { ListSkeleton } from '@/components/list-page';
import { LoadError } from '@/components/load-error';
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

/** A list of tasks, projects, areas or books that are edited in place. */
export function ItemTable<Item, Key extends string>({
  name,
  queryKey,
  list,
  columns,
  sortParams = defaultSortParams,
  empty,
  children,
}: {
  /** What the list holds. */
  name: 'tasks' | 'projects' | 'areas' | 'books';
  /** Says which items to list. The sort is added to it. */
  queryKey: [string, object];
  /** Asks the API for the items, in order. */
  list: (sort: Sort<Key>) => Promise<Item[]>;
  /** One without a width takes the space that is left. */
  columns: Column<Key>[];
  /** Needed when a page has more than one table. */
  sortParams?: SortParams;
  empty: string;
  children: (item: Item) => ReactNode;
}) {
  const container = useRef<HTMLDivElement>(null);
  const lastFocused = useRef<Element>(null);
  const { sort, changeSort } = useSort(
    columns.flatMap(({ sortKey }) => sortKey ?? []),
    sortParams,
  );
  const query = useQuery({
    queryKey: [...queryKey, sort],
    queryFn: () => list(sort),
    // Keeps the table, and keyboard focus, in place while a new order loads.
    placeholderData: keepPreviousData,
  });
  const items = query.data;

  // A change can move the item being edited to another tab. Keep keyboard users
  // in the list instead of sending them back to the top of the page.
  useEffect(() => {
    const wasRemoved = lastFocused.current?.isConnected === false;
    if (wasRemoved && document.activeElement === document.body) {
      container.current?.focus({ preventScroll: true });
    }
  }, [items]);

  if (!items) {
    return query.error ? (
      <LoadError title={`Could not load your ${name}`} queries={[query]} />
    ) : (
      <ListSkeleton label={`Loading ${name}`} />
    );
  }
  return (
    <div
      ref={container}
      tabIndex={-1}
      className="outline-none"
      onFocus={(event) => (lastFocused.current = event.target)}
    >
      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-4 py-6 text-lg text-muted-foreground">
          <Ship />
          <p>{empty}</p>
        </div>
      ) : (
        <Table className="min-w-5xl table-fixed">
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
                <span className="sr-only">Open or archive</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>{items.map(children)}</TableBody>
          <TableCaption className="px-2 text-left">
            {items.length} {items.length === 1 ? name.slice(0, -1) : name}
          </TableCaption>
        </Table>
      )}
    </div>
  );
}

/** A row that opens its item when its white space is clicked. */
export function ItemRow({
  name,
  description,
  address,
  cells,
  archiveButton,
}: {
  name: string;
  /** Marked with an icon in the first cell, if there is one. */
  description: string | null;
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
          {index === 0 && hasDescription ? (
            <div className="flex gap-2">
              {/* Level with the first line of a long title. */}
              <span className="mt-1 flex h-lh shrink-0 items-center">
                <FileTextIcon
                  role="img"
                  aria-label="Has a description"
                  className="size-4 text-muted-foreground"
                />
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
