'use client';

import { CreateProject } from '@/components/create-project';
import { FilterSelect } from '@/components/filter-select';
import { archiveTabs, ListPage, ListSkeleton } from '@/components/list-page';
import { LoadError } from '@/components/load-error';
import { ProjectTable } from '@/components/project-table';
import { useListAddress } from '@/hooks/use-list-address';
import { useAreas, useProjects } from '@/hooks/use-lists';
import { NO_MATCHES } from '@/lib/options';

export function ProjectListPage() {
  const address = useListAddress('/projects');
  const isArchived = address.get('view') === 'archived';
  const projects = useProjects();
  const areas = useAreas();
  const queries = [projects, areas];
  const area = areas.data?.find(({ id }) => id === address.get('area'));

  return (
    <ListPage
      title="Projects"
      createButton={
        areas.data && (
          <CreateProject areas={areas.data} areaId={area?.id ?? null} />
        )
      }
      filters={
        areas.data && (
          <FilterSelect
            name="area"
            items={areas.data}
            value={area?.id ?? null}
            onChange={(id) => address.set('area', id)}
          />
        )
      }
      tabs={archiveTabs(address, isArchived)}
    >
      {projects.data && areas.data ? (
        <ProjectTable
          key={String(isArchived)}
          projects={projects.data.filter(
            ({ archivedAt, areaId }) =>
              (archivedAt !== null) === isArchived &&
              (!area || areaId === area.id),
          )}
          areas={areas.data}
          empty={
            area
              ? NO_MATCHES
              : isArchived
                ? 'Nothing is archived.'
                : 'No projects yet.'
          }
        />
      ) : queries.some((query) => query.error) ? (
        <LoadError title="Could not load your projects" queries={queries} />
      ) : (
        <ListSkeleton label="Loading projects" />
      )}
    </ListPage>
  );
}
