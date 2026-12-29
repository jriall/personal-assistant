import type { AreaSort, ListAreas } from '@personal-assistant/api-client';
import { areaSorts, type Sort } from '@personal-assistant/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { AddButton } from '@/components/add-button';
import { AreaRow } from '@/components/area-row';
import { ArchiveViews } from '@/components/archive-views';
import { ItemList } from '@/components/item-list';
import { SortControl } from '@/components/list-controls';
import { ListScreen } from '@/components/list-screen';
import { usePagedList, useSavedList } from '@/hooks/use-paged-list';
import { areaListQuery, areaPages } from '@/lib/api';

export function AreaListScreen() {
  const [sort, setSort] = useState<Sort<AreaSort>>({});
  const router = useRouter();
  return (
    <ListScreen>
      <ArchiveViews
        onChange={() => setSort({})}
        controls={() => (
          <SortControl choices={areaSorts} sort={sort} onChange={setSort} />
        )}
        addButton={
          <AddButton
            label="New area"
            onPress={() => router.navigate('/areas/new')}
          />
        }
      >
        {(view) => <AreaList key={view} query={{ view, ...sort }} />}
      </ArchiveViews>
    </ListScreen>
  );
}

function AreaList({ query }: { query: ListAreas }) {
  const areas = usePagedList(
    areaPages(query),
    useSavedList(areaListQuery(query)),
  );
  return (
    <ItemList
      item="area"
      list={areas}
      empty={
        query.view === 'archived' ? 'Nothing is archived.' : 'No areas yet.'
      }
    >
      {(area) => <AreaRow area={area} />}
    </ItemList>
  );
}
