'use client';

import { ArchiveAreaButton, AreaNameCell } from '@/components/area-cells';
import { CreateArea } from '@/components/create-area';
import { ItemRow, ItemTable } from '@/components/item-table';
import { archiveTabs, ListPage, ListSkeleton } from '@/components/list-page';
import { LoadError } from '@/components/load-error';
import { useListAddress } from '@/hooks/use-list-address';
import { useAreas } from '@/hooks/use-lists';

export function AreaListPage() {
  const address = useListAddress('/areas');
  const isArchived = address.get('view') === 'archived';
  const areas = useAreas();

  return (
    <ListPage
      title="Areas"
      createButton={<CreateArea />}
      tabs={archiveTabs(address, isArchived)}
    >
      {areas.data ? (
        <ItemTable
          key={String(isArchived)}
          items={areas.data.filter(
            ({ archivedAt }) => (archivedAt !== null) === isArchived,
          )}
          columns={[{ label: 'Name', sortBy: (area) => area.name }]}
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
