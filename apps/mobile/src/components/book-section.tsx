import type { BookSort } from '@personal-assistant/api-client';
import { bookSorts, type Sort } from '@personal-assistant/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { BookRow } from '@/components/book-row';
import { ItemSection } from '@/components/item-section';
import { SortControl } from '@/components/list-controls';
import { booksQuery } from '@/lib/api';

/** The books in an area that are not archived. */
export function useActiveBooks(areaId: string) {
  const [sort, setSort] = useState<Sort<BookSort>>({});
  // Asks for every area's books, because that list is saved for when there is
  // no connection.
  const query = useQuery({
    ...booksQuery({ view: 'active', ...sort }),
    placeholderData: keepPreviousData,
  });
  return {
    query,
    items: query.data?.filter(({ areaIds }) => areaIds.includes(areaId)),
    sort,
    setSort,
  };
}

export function BookSection({
  books,
  areaId,
  canAdd,
}: {
  books: ReturnType<typeof useActiveBooks>;
  areaId: string;
  canAdd: boolean;
}) {
  const router = useRouter();
  return (
    <ItemSection
      item="book"
      items={books.items}
      query={books.query}
      empty="No books in this area."
      sortControl={
        <SortControl
          choices={bookSorts}
          sort={books.sort}
          onChange={books.setSort}
        />
      }
      onAdd={
        canAdd
          ? () =>
              router.navigate({
                pathname: '/books/new',
                params: { status: 'want_to_read', areaId },
              })
          : undefined
      }
    >
      {(book) => <BookRow book={book} />}
    </ItemSection>
  );
}
