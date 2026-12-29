'use client';

import {
  countLabel,
  EMPTY,
  type Page,
  type Paging,
  type Sort,
} from '@personal-assistant/shared';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  FileTextIcon,
  RepeatIcon,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  createContext,
  use,
  useRef,
  type ComponentProps,
  type MouseEvent,
  type ReactNode,
} from 'react';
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
  /** Names the value on a card, where it would not be clear by itself. */
  isNamedOnCard?: boolean;
  /** Does the same with an icon, for what is on most cards. */
  cardIcon?: LucideIcon;
  /** Puts it before the others on a card. */
  isFirstOnCard?: boolean;
  isHiddenOnCard?: boolean;
};

/**
 * Leaves out the columns that would say the same in every row, on the page of
 * a project or area. Everything in a project is also in the project's area.
 */
export const shownWithin = <Key,>(
  within: 'project' | 'area' | undefined,
  columns: Column<Key>[],
) =>
  columns.filter(
    ({ label }) =>
      !(within && label === 'Area') &&
      !(within === 'project' && label === 'Project'),
  );

const ColumnsContext = createContext<Column<unknown>[]>([]);

/**
 * A list of items, such as tasks, that are edited in place. Where there is no
 * room for a table, each row is a card with the item's properties beneath its
 * title, and the headings are a line of buttons for sorting.
 */
export function ItemTable<Item extends { id: string }, Key extends string>({
  name,
  queryKey,
  list,
  columns,
  sortParams = defaultSortParams,
  lead,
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
  /** Names a column of buttons before the first, for screen readers. */
  lead?: string;
  /** Names the column of buttons at the end, in the same way. */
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
          className="table-fixed border-separate border-spacing-0 max-wide:block wide:min-w-5xl wide:[&_tbody_tr:last-child_td]:border-b-0 wide:[&_td]:border-b wide:[&_th]:border-b"
        >
          <TableHeader
            className={
              columns.some(({ sortKey }) => sortKey)
                ? 'max-wide:block'
                : 'max-wide:hidden'
            }
          >
            <TableRow className="max-wide:flex max-wide:items-center max-wide:gap-1 max-wide:overflow-x-auto max-wide:px-2 max-wide:text-muted-foreground max-wide:[scrollbar-width:none] max-wide:before:shrink-0 max-wide:before:content-['Sort_by']">
              {lead && (
                <TableHead className="w-10 max-wide:hidden">
                  <span className="sr-only">{lead}</span>
                </TableHead>
              )}
              {columns.map(({ label, sortKey, width }) => {
                if (!sortKey) {
                  return (
                    <TableHead
                      key={label}
                      className={cn(width, 'max-wide:hidden')}
                    >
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
                    className={cn(
                      width,
                      'max-wide:flex max-wide:w-auto max-wide:shrink-0 max-wide:items-center max-wide:text-inherit max-wide:aria-[sort]:text-foreground',
                    )}
                  >
                    <button
                      type="button"
                      className="-mx-1.5 inline-flex items-center gap-1 rounded-md px-1.5 py-1 outline-none pointer-coarse:py-3 hover:bg-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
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
              <TableHead className="w-12 max-wide:hidden">
                <span className="sr-only">{actions}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody ref={body} className="max-wide:block">
            <ColumnsContext value={columns}>
              {items.map(children)}
            </ColumnsContext>
          </TableBody>
          <TableCaption className="px-2 text-left max-wide:block">
            {countLabel(total, name.slice(0, -1))}
          </TableCaption>
        </Table>
      )}
      <LoadMore name={name} list={paged} />
    </div>
  );
}

/** A row of the table, or a card where there is no room for one. */
export function ListRow({
  lead,
  cells,
  actions,
  className,
  ...props
}: {
  /** A button before the first cell, in a table that names its column. */
  lead?: ReactNode;
  /** In the same order as the table's columns. A card leaves out empty ones. */
  cells: ReactNode[];
  /** The buttons at the end, which are beside the title on a card. */
  actions: ReactNode;
} & Omit<ComponentProps<typeof TableRow>, 'children'>) {
  const columns = use(ColumnsContext);
  return (
    <TableRow
      className={cn(
        // On a card, the empty box before the properties starts a new line.
        'hover:bg-muted max-wide:flex max-wide:flex-wrap max-wide:items-center max-wide:gap-x-4 max-wide:px-2 max-wide:py-2 max-wide:before:order-2 max-wide:before:w-full',
        lead && 'max-wide:relative max-wide:pl-11',
        className,
      )}
      {...props}
    >
      {lead && (
        <TableCell className="p-1 max-wide:absolute max-wide:top-0.5 max-wide:left-0 max-wide:p-0">
          {lead}
        </TableCell>
      )}
      {cells.map((cell, index) => {
        const {
          label,
          isNamedOnCard,
          cardIcon: Icon,
          isFirstOnCard,
          isHiddenOnCard,
        } = columns[index] ?? {};
        return (
          <TableCell
            key={index}
            className={cn(
              'py-3',
              index === 0
                ? 'whitespace-normal max-wide:order-1 max-wide:min-w-0 max-wide:flex-1 max-wide:p-0 max-wide:text-base max-wide:pointer-coarse:pb-1.5'
                : 'max-wide:flex max-wide:max-w-full max-wide:min-w-0 max-wide:items-center max-wide:gap-2.5 max-wide:px-0 max-wide:py-1 max-wide:pointer-coarse:py-1.5 max-wide:has-[[data-empty]]:hidden',
              index > 0 &&
                (isFirstOnCard ? 'max-wide:order-3' : 'max-wide:order-4'),
              cell === EMPTY && 'text-muted-foreground max-wide:hidden',
              isHiddenOnCard && 'max-wide:hidden',
            )}
          >
            {isNamedOnCard && (
              <span className="shrink-0 text-muted-foreground wide:hidden">
                {label}
              </span>
            )}
            {Icon && (
              <Icon
                role="img"
                aria-label={label}
                className="size-3.5 shrink-0 text-muted-foreground wide:hidden"
              />
            )}
            {cell}
          </TableCell>
        );
      })}
      <TableCell className="max-wide:order-1 max-wide:-my-1 max-wide:self-start max-wide:p-0">
        <div className="flex items-center justify-end gap-1">{actions}</div>
      </TableCell>
    </TableRow>
  );
}

/** A row that opens its item when its white space is clicked. */
export function ItemRow({
  name,
  description,
  repeats,
  address,
  lead,
  cells,
  archiveButton,
}: {
  name: string;
  /** Marked with an icon in the first cell, if there is one. */
  description: string | null;
  /** How often it repeats, which also has an icon. */
  repeats?: string;
  address: string;
  lead?: ReactNode;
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

  const [title, ...properties] = cells;
  return (
    <ListRow
      className="cursor-pointer has-aria-expanded:bg-muted"
      onPointerDown={() => {
        wasEditing.current = document.activeElement instanceof HTMLInputElement;
      }}
      onClick={openFromWhiteSpace}
      lead={lead}
      cells={[
        hasDescription || repeats ? (
          <div className="flex gap-2">
            {/* Level with the first line of a long title. */}
            <span className="mt-1 flex h-lh shrink-0 items-center gap-1 text-muted-foreground pointer-coarse:mt-1.5">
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
            <div className="min-w-0 flex-1">{title}</div>
          </div>
        ) : (
          title
        ),
        ...properties,
      ]}
      actions={
        <>
          {/* White space cannot be reached by keyboard. */}
          <Link
            href={address}
            // One for every row would be a lot of requests.
            prefetch={false}
            aria-label={`Open ${name}`}
            className={cn(
              buttonVariants({ variant: 'secondary', size: 'sm' }),
              'sr-only focus:not-sr-only focus:px-2.5',
            )}
          >
            Open
          </Link>
          {archiveButton}
        </>
      }
    />
  );
}
