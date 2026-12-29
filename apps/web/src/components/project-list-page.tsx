'use client';

import {
  findFilter,
  NO_MATCHES,
  projectDueFilters,
  projectStatusFilters,
} from '@personal-assistant/shared';
import { CreateProject } from '@/components/create-project';
import { FilterSelect, PlaceFilterSelect } from '@/components/filter-select';
import { archiveTabs, ListPage, ListSkeleton } from '@/components/list-page';
import { LoadError } from '@/components/load-error';
import { ProjectTable } from '@/components/project-table';
import { useFilterCounts } from '@/hooks/use-filter-counts';
import { useListAddress } from '@/hooks/use-list-address';
import { useAreas } from '@/hooks/use-lists';
import { countProjects } from '@/lib/api';

export function ProjectListPage() {
  const address = useListAddress('/projects');
  const isArchived = address.get('view') === 'archived';
  const view = isArchived ? 'archived' : 'active';
  const areas = useAreas();
  const area = areas.data?.find(({ id }) => id === address.get('area'));
  // Anything in the address that is not a known filter is ignored.
  const status = findFilter(projectStatusFilters, address.get('status'));
  const due = findFilter(projectDueFilters, address.get('due'));
  const isFiltered = area !== undefined || status !== null || due !== null;
  const count = useFilterCounts(
    'projects',
    {
      view,
      areaId: area?.id,
      status: status ?? undefined,
      due: due ?? undefined,
    },
    countProjects,
    {
      enabled: areas.data !== undefined,
    },
  );

  return (
    <ListPage
      title="Projects"
      createButton={
        areas.data && (
          <CreateProject
            areas={areas.data}
            areaId={area?.id ?? null}
            status={status ?? undefined}
          />
        )
      }
      filters={
        areas.data && (
          <>
            <FilterSelect
              name="status"
              count={count('status')}
              options={projectStatusFilters}
              value={status}
              onChange={(value) => address.set('status', value)}
            />
            <FilterSelect
              name="due date"
              count={count('due')}
              options={projectDueFilters}
              value={due}
              onChange={(value) => address.set('due', value)}
            />
            <PlaceFilterSelect
              name="area"
              count={count('area')}
              items={areas.data}
              value={area?.id ?? null}
              onChange={(id) => address.set('area', id)}
            />
          </>
        )
      }
      tabs={archiveTabs(address, isArchived)}
    >
      {areas.data ? (
        <ProjectTable
          key={view}
          query={{
            view,
            areaId: area?.id,
            status: status ?? undefined,
            due: due ?? undefined,
          }}
          areas={areas.data}
          empty={
            isFiltered
              ? NO_MATCHES
              : isArchived
                ? 'Nothing is archived.'
                : 'No projects yet.'
          }
        />
      ) : areas.error ? (
        <LoadError title="Could not load your projects" queries={[areas]} />
      ) : (
        <ListSkeleton label="Loading projects" />
      )}
    </ListPage>
  );
}
