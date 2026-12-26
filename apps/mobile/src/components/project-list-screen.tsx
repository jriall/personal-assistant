import { nameOf } from '@personal-assistant/shared';
import { useQuery } from '@tanstack/react-query';
import { ArchiveViews, type ItemView } from '@/components/archive-views';
import { ItemList } from '@/components/item-list';
import { NameRow } from '@/components/name-row';
import { areasQuery, projectListQuery } from '@/lib/api';

export const ProjectListScreen = () => (
  <ArchiveViews>
    {(view) => <ProjectList key={view} view={view} />}
  </ArchiveViews>
);

function ProjectList({ view }: { view: ItemView }) {
  const projects = useQuery(projectListQuery({ view }));
  const areas = useQuery(areasQuery);
  return (
    <ItemList
      item="project"
      items={projects.data}
      queries={[projects, areas]}
      empty={view === 'archived' ? 'Nothing is archived.' : 'No projects yet.'}
    >
      {(project) => (
        <NameRow
          kind="project"
          item={project}
          area={nameOf(areas.data ?? [], project.areaId)}
        />
      )}
    </ItemList>
  );
}
