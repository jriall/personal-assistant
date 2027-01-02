import type {
  BookSort,
  BookView,
  ListBooks,
} from '@personal-assistant/api-client';
import {
  bookSorts,
  bookViews,
  findBookLayout,
  findBookView,
  NO_MATCHES,
  statusForNewBook,
  type BookLayout,
  type Sort,
} from '@personal-assistant/shared';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { AddButton } from '@/components/add-button';
import { BookLayoutSwitch } from '@/components/book-layout-switch';
import { CoverGrid, ReadingCard, UpNext } from '@/components/book-layouts';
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
import { getSavedLayouts, saveLayout } from '@/lib/book-layouts';

export function BookListScreen() {
  const [current, setCurrent] = useState<BookView | null>(null);
  const [areaId, setAreaId] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort<BookSort>>({});
  const [layouts, setLayouts] = useState(getSavedLayouts);
  const areas = useQuery(areasQuery);
  const router = useRouter();
  const { view, empty } = findBookView(current);
  const layout = findBookLayout(view, layouts[view] ?? null);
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
        <ListControls
          end={
            <BookLayoutSwitch
              value={layout}
              onChange={(next) => {
                setLayouts({ ...layouts, [view]: next });
                saveLayout(view, next);
              }}
            />
          }
        >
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
          layout={layout}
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

function BookList({
  query,
  layout,
  empty,
}: {
  query: ListBooks & { view: BookView };
  layout: BookLayout;
  empty: string;
}) {
  const list = usePagedList(bookPages(query), useSavedList(booksQuery(query)));
  if (layout === 'covers') {
    return <CoverGrid query={query} list={list} empty={empty} />;
  }
  const isReading = query.view === 'reading';
  return (
    <ItemList
      // Its rows are not those of the grid.
      key="list"
      item="book"
      list={list}
      empty={empty}
      footer={isReading ? <UpNext areaId={query.areaId} /> : undefined}
    >
      {(book) =>
        isReading ? (
          <ReadingCard book={book} />
        ) : (
          <BookRow book={book} view={query.view} />
        )
      }
    </ItemList>
  );
}
