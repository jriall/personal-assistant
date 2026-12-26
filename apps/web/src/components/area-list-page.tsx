'use client';

import { useSearchParams } from 'next/navigation';
import { ArchiveAreaButton, AreaNameCell } from '@/components/area-cells';
import { CreateArea } from '@/components/create-area';
import { ItemRow, ItemTable } from '@/components/item-table';
import { archiveTabs, ListPage, ListSkeleton } from '@/components/list-page';
import { LoadError } from '@/components/load-error';
import { useAreas } from '@/hooks/use-lists';

export function AreaListPage() {
  const isArchived = useSearchParams().get('view') === 'archived';
  const areas = useAreas();

  return (
    <ListPage
      title="Areas"
      createButton={<CreateArea />}
      tabs={archiveTabs('/areas', isArchived)}
    >
      {areas.data ? (
        <ItemTable
          key={String(isArchived)}
          items={areas.data.filter(
            ({ archivedAt }) => (archivedAt !== null) === isArchived,
          )}
          columns={['Name']}
          empty={isArchived ? 'Nothing is archived.' : 'No areas yet.'}
        >
          {(area) => (
            <ItemRow
              key={area.id}
              name={area.name}
              address={`/areas/${area.id}`}
              cells={[<AreaNameCell key="name" area={area} />]}
              archiveButton={<ArchiveAreaButton area={area} isIcon />}
            />
          )}
        </ItemTable>
      ) : areas.error ? (
        <LoadError title="Could not load your areas" queries={[areas]} />
      ) : (
        <ListSkeleton label="Loading areas" />
      )}
    </ListPage>
  );
}
