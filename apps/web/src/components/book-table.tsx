import type { Area, BookSort, ListBooks } from '@personal-assistant/api-client';
import {
  ArchiveBookButton,
  AuthorCell,
  BookAreasCell,
  BookStatusCell,
  BookTitleCell,
  FinishDateCell,
  RatingCell,
  StartDateCell,
} from '@/components/book-cells';
import { BookCover } from '@/components/book-cover';
import { ItemRow, ItemTable, type Column } from '@/components/item-table';
import type { SortParams } from '@/hooks/use-sort';
import { listBooks } from '@/lib/api';

const columns: Column<BookSort>[] = [
  { label: 'Title', sortKey: 'title' },
  { label: 'Author', sortKey: 'author', width: 'w-44', isLineOnCard: true },
  { label: 'Status', sortKey: 'status', width: 'w-32' },
  { label: 'Rating', sortKey: 'rating', width: 'w-26' },
  {
    label: 'Started',
    sortKey: 'startDate',
    width: 'w-30',
    isNamedOnCard: true,
  },
  {
    label: 'Finished',
    sortKey: 'finishDate',
    width: 'w-30',
    isNamedOnCard: true,
  },
  // A book can be in several, so there is no order to sort them in.
  { label: 'Areas', width: 'w-36', isHiddenOnCard: true },
];

export const BookTable = ({
  query,
  areas,
  sortParams,
  isPlainWhenEmpty,
  empty,
}: {
  /** Which books to list. */
  query: ListBooks;
  areas: Area[];
  sortParams?: SortParams;
  isPlainWhenEmpty?: boolean;
  empty: string;
}) => (
  <ItemTable
    name="books"
    queryKey={['books', query]}
    list={(options) => listBooks({ ...query, ...options })}
    columns={columns}
    sortParams={sortParams}
    empty={empty}
    isPlainWhenEmpty={isPlainWhenEmpty}
  >
    {(book) => (
      <ItemRow
        key={book.id}
        name={book.title}
        description={book.description}
        address={`/books/${book.id}`}
        cover={<BookCover book={book} className="w-12 max-wide:w-16" />}
        cells={[
          <BookTitleCell
            key="title"
            book={book}
            className="text-left wide:text-[15px]"
            linesMax="max-wide:line-clamp-2"
          />,
          <div key="author" data-empty={book.author ? undefined : ''}>
            <div className="max-wide:hidden">
              <AuthorCell book={book} />
            </div>
            {/* Only text on a card, as in the Android app, so that it can be
                just below the title. */}
            <p className="-mt-1.5 truncate text-sm text-muted-foreground wide:hidden">
              {book.author}
            </p>
          </div>,
          <BookStatusCell key="status" book={book} quiet={query.view} />,
          <RatingCell key="rating" book={book} />,
          // A card only has the later of the two dates, as in the Android app.
          <span key="start-date" data-empty={book.finishDate ? '' : undefined}>
            <StartDateCell book={book} />
          </span>,
          <FinishDateCell key="finish-date" book={book} />,
          <BookAreasCell key="areas" book={book} areas={areas} />,
        ]}
        archiveButton={<ArchiveBookButton book={book} isIcon />}
      />
    )}
  </ItemTable>
);
