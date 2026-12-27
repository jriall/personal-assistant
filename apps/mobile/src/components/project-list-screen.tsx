import type { ListProjects, ProjectSort } from '@personal-assistant/api-client';
import {
  nameOf,
  NO_MATCHES,
  projectSorts,
  type Sort,
} from '@personal-assistant/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { AddButton } from '@/components/add-button';
import { ArchiveViews } from '@/components/archive-views';
import { ItemList } from '@/components/item-list';
import { FilterControl, SortControl } from '@/components/list-controls';
import { NameRow } from '@/components/name-row';
import { areasQuery, projectListQuery } from '@/lib/api';

export function ProjectListScreen() {
  const [areaId, setAreaId] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort<ProjectSort>>({});
  const areas = useQuery(areasQuery);
  const router = useRouter();
  return (
    <ArchiveViews
      onChange={() => setSort({})}
      controls={
        <>
          <FilterControl
            name="area"
            items={areas.data}
            value={areaId}
            onChange={setAreaId}
          />
          <SortControl choices={projectSorts} sort={sort} onChange={setSort} />
        </>
      }
      addButton={
        <AddButton
          label="New project"
          onPress={() =>
            router.navigate({
              pathname: '/projects/new',
              params: areaId ? { areaId } : {},
            })
          }
        />
      }
    >
      {(view) => (
        <ProjectList
          key={view}
          query={{ view, areaId: areaId ?? undefined, ...sort }}
        />
      )}
    </ArchiveViews>
  );
}

function ProjectList({ query }: { query: ListProjects }) {
  const projects = useQuery({
    ...projectListQuery(query),
    // Keeps the list in place while a new filter or order loads.
    placeholderData: keepPreviousData,
  });
  const areas = useQuery(areasQuery);
  return (
    <ItemList
      item="project"
      items={projects.data}
      queries={[projects, areas]}
      empty={
        query.areaId
          ? NO_MATCHES
          : query.view === 'archived'
            ? 'Nothing is archived.'
            : 'No projects yet.'
      }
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
