import type {
  Area,
  Book,
  BookView,
  ListBooks,
} from '@personal-assistant/api-client';
import {
  bookSorts,
  countLabel,
  formatDate,
  groupByYear,
  ratingOptions,
  UP_NEXT_MAX,
} from '@personal-assistant/shared';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { BookAreasCell, BookStatusCell } from '@/components/book-cells';
import { BookCover } from '@/components/book-cover';
import { ItemList, useItemList } from '@/components/item-list';
import { Stars } from '@/components/stars';
import { useSlideRows } from '@/hooks/use-slide-rows';
import { listBooks } from '@/lib/api';

// The ways of showing books other than as a table, which `BookTable` does.

type Query = ListBooks & { view: BookView };
type Props = { query: Query; empty: string };

/** In the same order, and from the same copy, as the table of the same books. */
const useBooks = (query: Query) =>
  useItemList({
    queryKey: ['books', query],
    list: (options) => listBooks({ ...query, ...options }),
    sortChoices: bookSorts,
  });

const Total = ({ total }: { total: number }) => (
  <p className="mt-4 text-sm text-muted-foreground">
    {countLabel(total, 'book')}
  </p>
);

const focusRing =
  'rounded-[4px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/** What is being read, which there is rarely much of, with large covers. */
export function ReadingCards({
  query,
  empty,
  areas,
}: Props & { areas: Area[] }) {
  const list = useBooks(query);
  const cards = useSlideRows<HTMLDivElement>(
    list.paged.query.data,
    list.paged.shownKey,
  );
  return (
    <ItemList name="books" list={list} empty={empty}>
      {({ items, total }) => (
        <>
          <div
            ref={cards}
            className="grid gap-x-6 wide:grid-cols-[repeat(auto-fit,minmax(min(100%,420px),1fr))] wide:gap-y-6"
          >
            {items.map((book) => (
              <ReadingCard key={book.id} book={book} areas={areas} />
            ))}
          </div>
          <Total total={total} />
        </>
      )}
    </ItemList>
  );
}

function ReadingCard({ book, areas }: { book: Book; areas: Area[] }) {
  const address = `/books/${book.id}`;
  return (
    <article
      aria-label={book.title}
      className="flex gap-4 border-b py-4 wide:gap-5 wide:rounded-lg wide:border wide:bg-card wide:p-5"
    >
      {/* The title is a link too, and one is enough without a mouse. */}
      <Link
        href={address}
        prefetch={false}
        aria-hidden
        tabIndex={-1}
        className="self-start"
      >
        <BookCover book={book} className="w-24 wide:w-32" />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <Link
          href={address}
          prefetch={false}
          aria-label={`Open ${book.title}`}
          className={focusRing}
        >
          <span className="block text-lg leading-6 font-medium wrap-anywhere wide:text-xl wide:leading-6.5 wide:font-semibold">
            {book.title}
          </span>
          <span className="block text-sm max-wide:text-muted-foreground wide:mt-1">
            {book.author}
          </span>
          {book.startDate && (
            <span className="block text-sm text-muted-foreground">
              Started {formatDate(book.startDate)}
            </span>
          )}
        </Link>
        <div className="mt-auto flex flex-wrap items-center gap-x-3 pt-2 text-sm *:min-w-0 pointer-coarse:pt-3.5">
          <BookStatusCell book={book} quiet={book.status} />
          {book.areaIds.length > 0 && (
            <div className="text-muted-foreground">
              <BookAreasCell book={book} areas={areas} />
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

/** The newest books to read, for choosing one. Nothing while there are none. */
export function UpNext({ areaId }: { areaId?: string }) {
  const query = { view: 'want_to_read', areaId, limit: UP_NEXT_MAX } as const;
  const { data } = useQuery({
    queryKey: ['books', query],
    queryFn: () => listBooks({ ...query, offset: 0 }),
  });
  if (!data?.items.length) return null;
  return (
    <section aria-label="Up next" className="animate-in fade-in-0">
      <h2 className="mb-3 text-lg font-semibold wide:mt-2 wide:mb-4 wide:text-2xl">
        Up next
      </h2>
      {/* On a phone it scrolls sideways, to the edges of the screen. */}
      <ul className="flex items-end gap-3 max-wide:-mx-4 max-wide:overflow-x-auto max-wide:px-4 max-wide:pt-1 max-wide:pb-2 max-wide:[scrollbar-width:none] max-wide:sm:-mx-6 max-wide:sm:px-6 wide:flex-wrap wide:gap-5">
        {data.items.map((book) => (
          <li key={book.id}>
            <CoverLink book={book}>
              <BookCover book={book} className="w-21 wide:w-30" />
            </CoverLink>
          </li>
        ))}
      </ul>
    </section>
  );
}

const CoverLink = ({
  book,
  label,
  children,
}: {
  book: Book;
  /** What a screen reader says after the title. */ label?: string;
  children: ReactNode;
}) => (
  <Link
    href={`/books/${book.id}`}
    prefetch={false}
    aria-label={[`Open ${book.title}`, label].filter(Boolean).join(', ')}
    title={book.title}
    className={`flex flex-col ${focusRing}`}
  >
    {children}
  </Link>
);

/** Books as their covers, by the year they were finished where that is known. */
export function CoverGrid({ query, empty }: Props) {
  const list = useBooks(query);
  // Another sort would split the years up.
  const hasYears = query.view === 'read' && !list.sort.sort;
  return (
    <ItemList name="books" list={list} empty={empty}>
      {({ items, total }) => (
        <div className="flex flex-col gap-5 max-wide:pt-4 wide:gap-6">
          {hasYears ? (
            groupByYear(items).map(({ label, items }) => (
              <section key={label} aria-label={label}>
                <h2 className="mb-3 text-lg font-semibold wide:mb-4 wide:text-2xl">
                  {label}
                </h2>
                <Covers books={items} />
              </section>
            ))
          ) : (
            <Covers books={items} />
          )}
          <Total total={total} />
        </div>
      )}
    </ItemList>
  );
}

const ratingLabel = (rating: Book['rating']) =>
  ratingOptions.find(({ value }) => value === rating)?.spokenLabel;

/** Three across on a phone, where the covers say what the books are. */
const Covers = ({ books }: { books: Book[] }) => (
  <ul className="grid grid-cols-[repeat(auto-fill,minmax(95px,1fr))] gap-x-3.5 gap-y-4 wide:grid-cols-[repeat(auto-fill,minmax(150px,1fr))] wide:gap-x-6 wide:gap-y-7">
    {books.map((book) => (
      <li
        key={book.id}
        className="flex flex-col justify-end wide:justify-start"
      >
        <CoverLink book={book} label={ratingLabel(book.rating)}>
          {/* Covers stand on the same line, whatever their shapes. */}
          <span className="flex items-end wide:h-[237px]">
            <BookCover
              book={book}
              className="w-full max-w-27.5 wide:max-w-36.5"
            />
          </span>
          <span className="mt-2.5 text-sm max-wide:hidden">
            <span className="line-clamp-2 font-medium">{book.title}</span>
            <span className="block text-muted-foreground">{book.author}</span>
          </span>
          {book.rating !== null && (
            <Stars
              count={book.rating}
              className="text-sm max-wide:mt-1 wide:leading-5.5"
            />
          )}
        </CoverLink>
      </li>
    ))}
  </ul>
);
