'use client';

import { ArrowDownIcon, ArrowUpIcon } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { buttonVariants } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { sortItems, type Direction, type SortValue } from '@/lib/sort';
import { cn } from '@/lib/utils';

export type Column<Item> = {
  label: string;
  sortBy: (item: Item) => SortValue;
  /** A fixed width, so that editing never moves the other columns. */
  width?: string;
};

/** A table of tasks, projects or areas that are edited in place. */
export function ItemTable<Item>({
  items,
  columns,
  empty,
  children,
}: {
  /** In the order to use until a column is sorted. */
  items: Item[];
  /** One without a width takes the space that is left. */
  columns: Column<Item>[];
  empty: string;
  children: (item: Item) => ReactNode;
}) {
  const container = useRef<HTMLDivElement>(null);
  const lastFocused = useRef<Element>(null);
  const [sort, setSort] = useState<{ label: string; direction: Direction }>();
  const sortBy = columns.find(({ label }) => label === sort?.label)?.sortBy;
  const sorted =
    sort && sortBy ? sortItems(items, sortBy, sort.direction) : items;

  /** Ascending, then descending, then back to the original order. */
  function changeSort(label: string) {
    if (sort?.label !== label) setSort({ label, direction: 'ascending' });
    else if (sort.direction === 'ascending') {
      setSort({ label, direction: 'descending' });
    } else setSort(undefined);
  }

  // A change can move the item being edited to another tab. Keep keyboard users
  // in the list instead of sending them back to the top of the page.
  useEffect(() => {
    const wasRemoved = lastFocused.current?.isConnected === false;
    if (wasRemoved && document.activeElement === document.body) {
      container.current?.focus({ preventScroll: true });
    }
  }, [items]);

  return (
    <div
      ref={container}
      tabIndex={-1}
      className="outline-none"
      onFocus={(event) => (lastFocused.current = event.target)}
    >
      {items.length === 0 ? (
        <p className="py-12 text-center text-muted-foreground">{empty}</p>
      ) : (
        <Table className="min-w-5xl table-fixed">
          <TableHeader>
            <TableRow>
              {columns.map(({ label, width }) => {
                const direction =
                  sort?.label === label ? sort.direction : undefined;
                return (
                  <TableHead
                    key={label}
                    aria-sort={direction}
                    className={width}
                  >
                    <button
                      type="button"
                      className="-mx-1.5 inline-flex items-center gap-1 rounded-md px-1.5 py-1 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                      onClick={() => changeSort(label)}
                    >
                      {label}
                      {direction === 'ascending' && (
                        <ArrowUpIcon className="size-3.5" />
                      )}
                      {direction === 'descending' && (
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
          <TableBody>{sorted.map(children)}</TableBody>
        </Table>
      )}
    </div>
  );
}

/** A row that opens its item when its white space is clicked. */
export function ItemRow({
  name,
  address,
  cells,
  archiveButton,
}: {
  name: string;
  address: string;
  /** In the same order as the table's columns. */
  cells: ReactNode[];
  archiveButton: ReactNode;
}) {
  const router = useRouter();
  const wasEditing = useRef(false);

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
      className="cursor-pointer"
      onPointerDown={() => {
        wasEditing.current = document.activeElement instanceof HTMLInputElement;
      }}
      onClick={openFromWhiteSpace}
    >
      {cells.map((cell, index) => (
        <TableCell key={index} className="first:whitespace-normal">
          {cell}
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
