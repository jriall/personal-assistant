'use client';

import {
  bookViews,
  findBookLayout,
  findBookView,
  NO_MATCHES,
  statusForNewBook,
} from '@personal-assistant/shared';
import { ArchiveIcon } from 'lucide-react';
import { BookLayoutSwitch } from '@/components/book-layout-switch';
import { CoverGrid, ReadingCards, UpNext } from '@/components/book-layouts';
import { BookTable } from '@/components/book-table';
import { CreateBook } from '@/components/create-book';
import { PlaceFilterSelect } from '@/components/filter-select';
import { ListPage, ListSkeleton } from '@/components/list-page';
import { LoadError } from '@/components/load-error';
import { useFilterCounts } from '@/hooks/use-filter-counts';
import { useListAddress } from '@/hooks/use-list-address';
import { useAreas } from '@/hooks/use-lists';
import { countBooks } from '@/lib/api';

export function BookListPage() {
  const address = useListAddress('/books');
  const { view, empty } = findBookView(address.get('view'));
  const layout = findBookLayout(view, address.get('show'));
  const areas = useAreas();
  // Anything in the address that is not a known area is ignored.
  const area = areas.data?.find(({ id }) => id === address.get('area'));
  const count = useFilterCounts(
    'books',
    { view, areaId: area?.id },
    countBooks,
    {
      enabled: areas.data !== undefined,
    },
  );

  const list = {
    query: { view, areaId: area?.id },
    empty: area ? NO_MATCHES : empty,
  };

  return (
    <ListPage
      title="Books"
      createButton={
        areas.data && (
          <CreateBook
            status={statusForNewBook(view)}
            areaId={area?.id}
            areas={areas.data}
          />
        )
      }
      filters={
        areas.data && (
          <>
            <BookLayoutSwitch
              value={layout}
              onChange={(layout) => address.replace('show', layout)}
            />
            <PlaceFilterSelect
              name="area"
              count={count('area')}
              items={areas.data}
              value={area?.id ?? null}
              onChange={(id) => address.set('area', id)}
            />
          </>
        )
      }
      tabs={bookViews.map((tab) => ({
        label: tab.label,
        address: address.withParam('view', tab.view),
        isCurrent: tab.view === view,
        icon: tab.view === 'archived' ? ArchiveIcon : undefined,
        startsRight: tab.view === 'archived',
      }))}
    >
      {areas.data ? (
        layout === 'covers' ? (
          <CoverGrid key={view} {...list} />
        ) : view === 'reading' ? (
          <>
            <ReadingCards {...list} areas={areas.data} />
            <UpNext areaId={area?.id} />
          </>
        ) : (
          <BookTable key={view} {...list} areas={areas.data} />
        )
      ) : areas.error ? (
        <LoadError title="Could not load your books" queries={[areas]} />
      ) : (
        <ListSkeleton label="Loading books" />
      )}
    </ListPage>
  );
}
