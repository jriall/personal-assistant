'use client';

import {
  bookViews,
  findBookView,
  NO_MATCHES,
  statusForNewBook,
} from '@personal-assistant/shared';
import { ArchiveIcon } from 'lucide-react';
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
          <PlaceFilterSelect
            name="area"
            count={count('area')}
            items={areas.data}
            value={area?.id ?? null}
            onChange={(id) => address.set('area', id)}
          />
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
        <BookTable
          key={view}
          query={{ view, areaId: area?.id }}
          areas={areas.data}
          empty={area ? NO_MATCHES : empty}
        />
      ) : areas.error ? (
        <LoadError title="Could not load your books" queries={[areas]} />
      ) : (
        <ListSkeleton label="Loading books" />
      )}
    </ListPage>
  );
}
