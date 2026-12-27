import type { AreaSort, ListAreas } from '@personal-assistant/api-client';
import { areaSorts, type Sort } from '@personal-assistant/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { AddButton } from '@/components/add-button';
import { ArchiveViews } from '@/components/archive-views';
import { ItemList } from '@/components/item-list';
import { SortControl } from '@/components/list-controls';
import { NameRow } from '@/components/name-row';
import { areaListQuery } from '@/lib/api';

export function AreaListScreen() {
  const [sort, setSort] = useState<Sort<AreaSort>>({});
  const router = useRouter();
  return (
    <ArchiveViews
      onChange={() => setSort({})}
      controls={
        <SortControl choices={areaSorts} sort={sort} onChange={setSort} />
      }
      addButton={
        <AddButton
          label="New area"
          onPress={() => router.navigate('/areas/new')}
        />
      }
    >
      {(view) => <AreaList key={view} query={{ view, ...sort }} />}
    </ArchiveViews>
  );
}

function AreaList({ query }: { query: ListAreas }) {
  const areas = useQuery({
    ...areaListQuery(query),
    // Keeps the list in place while a new order loads.
    placeholderData: keepPreviousData,
  });
  return (
    <ItemList
      item="area"
      items={areas.data}
      queries={[areas]}
      empty={
        query.view === 'archived' ? 'Nothing is archived.' : 'No areas yet.'
      }
    >
      {(area) => <NameRow kind="area" item={area} />}
    </ItemList>
  );
}
