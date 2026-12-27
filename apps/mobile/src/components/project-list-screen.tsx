import type {
  ListProjects,
  Project,
  ProjectDue,
  ProjectSort,
} from '@personal-assistant/api-client';
import {
  nameOf,
  NO_MATCHES,
  projectDueFilters,
  projectSorts,
  projectStatusFilters,
  type Sort,
} from '@personal-assistant/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { AddButton } from '@/components/add-button';
import { ArchiveViews } from '@/components/archive-views';
import { ItemList } from '@/components/item-list';
import {
  FilterControl,
  PlaceFilterControl,
  SortControl,
} from '@/components/list-controls';
import { ProjectRow } from '@/components/project-row';
import { useToday } from '@/hooks/use-today';
import { areasQuery, projectListQuery } from '@/lib/api';

export function ProjectListScreen() {
  const [areaId, setAreaId] = useState<string | null>(null);
  const [status, setStatus] = useState<Project['status'] | null>(null);
  const [due, setDue] = useState<ProjectDue | null>(null);
  const [sort, setSort] = useState<Sort<ProjectSort>>({});
  const areas = useQuery(areasQuery);
  const router = useRouter();
  return (
    <ArchiveViews
      onChange={() => setSort({})}
      controls={
        <>
          <FilterControl
            name="status"
            options={projectStatusFilters}
            value={status}
            onChange={setStatus}
          />
          <FilterControl
            name="due date"
            options={projectDueFilters}
            value={due}
            onChange={setDue}
          />
          <PlaceFilterControl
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
              params: { ...(areaId && { areaId }), ...(status && { status }) },
            })
          }
        />
      }
    >
      {(view) => (
        <ProjectList
          key={view}
          query={{
            view,
            areaId: areaId ?? undefined,
            status: status ?? undefined,
            due: due ?? undefined,
            ...sort,
          }}
        />
      )}
    </ArchiveViews>
  );
}

function ProjectList({ query }: { query: ListProjects }) {
  const today = useToday();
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
        query.areaId || query.status || query.due
          ? NO_MATCHES
          : query.view === 'archived'
            ? 'Nothing is archived.'
            : 'No projects yet.'
      }
    >
      {(project) => (
        <ProjectRow
          project={project}
          today={today}
          area={nameOf(areas.data ?? [], project.areaId)}
        />
      )}
    </ItemList>
  );
}
