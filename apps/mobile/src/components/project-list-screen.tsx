import type {
  ListProjects,
  Project,
  ProjectDue,
  ProjectSort,
} from '@personal-assistant/api-client';
import {
  NO_MATCHES,
  projectDueFilters,
  projectSorts,
  projectStatusFilters,
  type Sort,
} from '@personal-assistant/shared';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { AddButton } from '@/components/add-button';
import { ArchiveViews, type ItemView } from '@/components/archive-views';
import { ItemList } from '@/components/item-list';
import {
  FilterControl,
  PlaceFilterControl,
  SortControl,
} from '@/components/list-controls';
import { ListScreen } from '@/components/list-screen';
import { ProjectRow } from '@/components/project-row';
import { usePagedList, useSavedList } from '@/hooks/use-paged-list';
import { useToday } from '@/hooks/use-today';
import {
  areasQuery,
  projectListQuery,
  projectPages,
  projectsQuery,
} from '@/lib/api';
import { matchesProject, type ProjectFilters } from '@/lib/filters';

export function ProjectListScreen() {
  const [areaId, setAreaId] = useState<string | null>(null);
  const [status, setStatus] = useState<Project['status'] | null>(null);
  const [due, setDue] = useState<ProjectDue | null>(null);
  const [sort, setSort] = useState<Sort<ProjectSort>>({});
  const areas = useQuery(areasQuery);
  const router = useRouter();
  const today = useToday();
  const projects = useQuery(projectsQuery);
  const count = (view: ItemView, changes: Partial<ProjectFilters>) =>
    projects.data?.filter(
      (project) =>
        (project.archivedAt !== null) === (view === 'archived') &&
        matchesProject(project, { areaId, status, due, ...changes }, today),
    ).length;
  return (
    <ListScreen>
      <ArchiveViews
        onChange={() => setSort({})}
        controls={(view) => (
          <>
            <FilterControl
              name="status"
              options={projectStatusFilters}
              count={(value) => count(view, { status: value })}
              value={status}
              onChange={setStatus}
            />
            <FilterControl
              name="due date"
              options={projectDueFilters}
              count={(value) => count(view, { due: value })}
              value={due}
              onChange={setDue}
            />
            <PlaceFilterControl
              name="area"
              items={areas.data}
              count={(id) => count(view, { areaId: id })}
              value={areaId}
              onChange={setAreaId}
            />
            <SortControl
              choices={projectSorts}
              sort={sort}
              onChange={setSort}
            />
          </>
        )}
        addButton={
          <AddButton
            label="New project"
            onPress={() =>
              router.navigate({
                pathname: '/projects/new',
                params: {
                  ...(areaId && { areaId }),
                  ...(status && { status }),
                },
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
    </ListScreen>
  );
}

function ProjectList({ query }: { query: ListProjects }) {
  const today = useToday();
  const projects = usePagedList(
    projectPages(query),
    useSavedList(projectListQuery(query)),
  );
  const areas = useQuery(areasQuery);
  return (
    <ItemList
      item="project"
      list={projects}
      queries={[areas]}
      empty={
        query.areaId || query.status || query.due
          ? NO_MATCHES
          : query.view === 'archived'
            ? 'Nothing is archived.'
            : 'No projects yet.'
      }
    >
      {(project) => (
        <ProjectRow project={project} today={today} areas={areas.data} />
      )}
    </ItemList>
  );
}
