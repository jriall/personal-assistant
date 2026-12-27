import type {
  BookSort,
  BookView,
  ListBooks,
} from '@personal-assistant/api-client';
import {
  bookSorts,
  bookViews,
  findBookView,
  nameOf,
  NO_MATCHES,
  statusForNewBook,
  type Sort,
} from '@personal-assistant/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { AddButton } from '@/components/add-button';
import { BookRow } from '@/components/book-row';
import { ItemList } from '@/components/item-list';
import {
  PlaceFilterControl,
  ListControls,
  SortControl,
} from '@/components/list-controls';
import { ViewTabs } from '@/components/view-tabs';
import { areasQuery, booksQuery } from '@/lib/api';

export function BookListScreen() {
  const [current, setCurrent] = useState<BookView | null>(null);
  const [areaId, setAreaId] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort<BookSort>>({});
  const areas = useQuery(areasQuery);
  const router = useRouter();
  const { view, empty } = findBookView(current);
  return (
    <View className="flex-1 bg-background">
      <ViewTabs
        tabs={bookViews}
        current={view}
        onChange={(next) => {
          setCurrent(next);
          // Each view opens in its own order, but keeps the filter.
          setSort({});
        }}
      />
      <ListControls>
        <PlaceFilterControl
          name="area"
          items={areas.data}
          value={areaId}
          onChange={setAreaId}
        />
        <SortControl choices={bookSorts} sort={sort} onChange={setSort} />
      </ListControls>
      <BookList
        key={view}
        query={{ view, areaId: areaId ?? undefined, ...sort }}
        empty={areaId ? NO_MATCHES : empty}
      />
      <AddButton
        label="New book"
        onPress={() =>
          router.navigate({
            pathname: '/books/new',
            params: {
              status: statusForNewBook(view),
              ...(areaId && { areaId }),
            },
          })
        }
      />
    </View>
  );
}

function BookList({ query, empty }: { query: ListBooks; empty: string }) {
  const books = useQuery({
    ...booksQuery(query),
    // Keeps the list in place while a new filter or order loads.
    placeholderData: keepPreviousData,
  });
  const areas = useQuery(areasQuery);
  return (
    <ItemList
      item="book"
      items={books.data}
      queries={[books, areas]}
      empty={empty}
    >
      {(book) => (
        <BookRow
          book={book}
          areas={book.areaIds.flatMap(
            (id) => nameOf(areas.data ?? [], id) ?? [],
          )}
        />
      )}
    </ItemList>
  );
}
