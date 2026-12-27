import type { BookSort } from '@personal-assistant/api-client';
import { bookSorts, type Sort } from '@personal-assistant/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { BookRow } from '@/components/book-row';
import { ItemSection } from '@/components/item-section';
import { SortControl } from '@/components/list-controls';
import { usePagedList, useSavedList } from '@/hooks/use-paged-list';
import { bookPages, booksQuery } from '@/lib/api';

/** The books in an area that are not archived. */
export function useActiveBooks(areaId: string) {
  const [sort, setSort] = useState<Sort<BookSort>>({});
  // The copy has every area's books.
  const saved = useSavedList(booksQuery({ view: 'active', ...sort }));
  const list = usePagedList(
    bookPages({ view: 'active', areaId, ...sort }),
    saved && {
      ...saved,
      items: saved.items.filter(({ areaIds }) => areaIds.includes(areaId)),
    },
  );
  return { list, sort, setSort };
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
      list={books.list}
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
