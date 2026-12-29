import type {
  BookSort,
  BookView,
  ListBooks,
} from '@personal-assistant/api-client';
import {
  bookSorts,
  bookViews,
  findBookView,
  NO_MATCHES,
  statusForNewBook,
  type Sort,
} from '@personal-assistant/shared';
import { useQuery } from '@tanstack/react-query';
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
import { ListHeader } from '@/components/list-header';
import { ViewContent } from '@/components/view-content';
import { ViewTabs } from '@/components/view-tabs';
import { usePagedList, useSavedList } from '@/hooks/use-paged-list';
import { areasQuery, bookPages, booksQuery } from '@/lib/api';

export function BookListScreen() {
  const [current, setCurrent] = useState<BookView | null>(null);
  const [areaId, setAreaId] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort<BookSort>>({});
  const areas = useQuery(areasQuery);
  const router = useRouter();
  const { view, empty } = findBookView(current);
  const saved = useSavedList(booksQuery({ view }));
  return (
    <View className="flex-1 bg-background">
      <ListHeader>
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
            count={(id) =>
              saved?.items.filter(
                ({ areaIds }) => id === null || areaIds.includes(id),
              ).length
            }
            value={areaId}
            onChange={setAreaId}
          />
          <SortControl choices={bookSorts} sort={sort} onChange={setSort} />
        </ListControls>
      </ListHeader>
      <ViewContent tabs={bookViews} current={view}>
        <BookList
          query={{ view, areaId: areaId ?? undefined, ...sort }}
          empty={areaId ? NO_MATCHES : empty}
        />
      </ViewContent>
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
  const books = usePagedList(bookPages(query), useSavedList(booksQuery(query)));
  return (
    <ItemList item="book" list={books} empty={empty}>
      {(book) => <BookRow book={book} view={query.view} />}
    </ItemList>
  );
}
