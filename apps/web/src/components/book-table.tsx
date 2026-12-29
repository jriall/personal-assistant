import type { Area, BookSort, ListBooks } from '@personal-assistant/api-client';
import { LayersIcon } from 'lucide-react';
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
import { ItemRow, ItemTable, type Column } from '@/components/item-table';
import type { SortParams } from '@/hooks/use-sort';
import { listBooks } from '@/lib/api';

const columns: Column<BookSort>[] = [
  { label: 'Title', sortKey: 'title' },
  { label: 'Author', sortKey: 'author', width: 'w-44' },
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
  { label: 'Areas', width: 'w-36', cardIcon: LayersIcon },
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
        cells={[
          <BookTitleCell key="title" book={book} />,
          <AuthorCell key="author" book={book} />,
          <BookStatusCell key="status" book={book} quiet={query.view} />,
          <RatingCell key="rating" book={book} />,
          <StartDateCell key="start-date" book={book} />,
          <FinishDateCell key="finish-date" book={book} />,
          <BookAreasCell key="areas" book={book} areas={areas} />,
        ]}
        archiveButton={<ArchiveBookButton book={book} isIcon />}
      />
    )}
  </ItemTable>
);
