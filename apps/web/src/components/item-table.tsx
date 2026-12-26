'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, type MouseEvent, type ReactNode } from 'react';
import { buttonVariants } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';

/** A table of tasks, projects or areas that are edited in place. */
export function ItemTable<Item>({
  items,
  columns,
  empty,
  children,
}: {
  items: Item[];
  /** The first column takes the spare width. */
  columns: string[];
  empty: string;
  children: (item: Item) => ReactNode;
}) {
  const container = useRef<HTMLDivElement>(null);
  const lastFocused = useRef<Element>(null);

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
        <Table>
          <TableHeader>
            <TableRow>
              {columns.map((column) => (
                <TableHead key={column} className="first:w-full">
                  {column}
                </TableHead>
              ))}
              <TableHead>
                <span className="sr-only">Open or archive</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>{items.map(children)}</TableBody>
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
        <TableCell
          key={index}
          className="first:min-w-60 first:whitespace-normal"
        >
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
