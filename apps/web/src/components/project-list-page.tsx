'use client';

import { NO_MATCHES } from '@personal-assistant/shared';
import { CreateProject } from '@/components/create-project';
import { FilterSelect } from '@/components/filter-select';
import { archiveTabs, ListPage, ListSkeleton } from '@/components/list-page';
import { LoadError } from '@/components/load-error';
import { ProjectTable } from '@/components/project-table';
import { useListAddress } from '@/hooks/use-list-address';
import { useAreas } from '@/hooks/use-lists';

export function ProjectListPage() {
  const address = useListAddress('/projects');
  const isArchived = address.get('view') === 'archived';
  const view = isArchived ? 'archived' : 'active';
  const areas = useAreas();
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
      {areas.data ? (
        <ProjectTable
          key={view}
          query={{ view, areaId: area?.id }}
          areas={areas.data}
          empty={
            area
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
