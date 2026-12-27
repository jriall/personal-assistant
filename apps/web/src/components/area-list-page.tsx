'use client';

import type { AreaSort } from '@personal-assistant/api-client';
import { ArchiveAreaButton, AreaNameCell } from '@/components/area-cells';
import { CreateArea } from '@/components/create-area';
import { ItemRow, ItemTable, type Column } from '@/components/item-table';
import { archiveTabs, ListPage } from '@/components/list-page';
import { useListAddress } from '@/hooks/use-list-address';
import { listAreas } from '@/lib/api';

const columns: Column<AreaSort>[] = [{ label: 'Name', sortKey: 'name' }];

export function AreaListPage() {
  const address = useListAddress('/areas');
  const isArchived = address.get('view') === 'archived';
  const view = isArchived ? 'archived' : 'active';

  return (
    <ListPage
      title="Areas"
      createButton={<CreateArea />}
      tabs={archiveTabs(address, isArchived)}
    >
      <ItemTable
        key={view}
        name="areas"
        queryKey={['areas', { view }]}
        list={(options) => listAreas({ view, ...options })}
        columns={columns}
        empty={isArchived ? 'Nothing is archived.' : 'No areas yet.'}
      >
        {(area) => (
          <ItemRow
            key={area.id}
            name={area.name}
            description={area.description}
            address={`/areas/${area.id}`}
            cells={[<AreaNameCell key="name" area={area} />]}
            archiveButton={<ArchiveAreaButton area={area} isIcon />}
          />
        )}
      </ItemTable>
    </ListPage>
  );
}
