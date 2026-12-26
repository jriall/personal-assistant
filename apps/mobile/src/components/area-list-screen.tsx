import { useQuery } from '@tanstack/react-query';
import { ArchiveViews, type ItemView } from '@/components/archive-views';
import { ItemList } from '@/components/item-list';
import { NameRow } from '@/components/name-row';
import { areaListQuery } from '@/lib/api';

export const AreaListScreen = () => (
  <ArchiveViews>{(view) => <AreaList key={view} view={view} />}</ArchiveViews>
);

function AreaList({ view }: { view: ItemView }) {
  const areas = useQuery(areaListQuery({ view }));
  return (
    <ItemList
      item="area"
      items={areas.data}
      queries={[areas]}
      empty={view === 'archived' ? 'Nothing is archived.' : 'No areas yet.'}
    >
      {(area) => <NameRow kind="area" item={area} />}
    </ItemList>
  );
}
