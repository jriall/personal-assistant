'use client';

import {
  emptyNotes,
  filterOptions,
  findPlace,
  NO_MATCHES,
} from '@personal-assistant/shared';
import { CreateNote } from '@/components/create-note';
import { PlaceFilterSelect } from '@/components/filter-select';
import { archiveTabs, ListPage, ListSkeleton } from '@/components/list-page';
import { LoadError } from '@/components/load-error';
import { NoteTable } from '@/components/note-table';
import { useFilterCounts } from '@/hooks/use-filter-counts';
import { useListAddress } from '@/hooks/use-list-address';
import { useAreas, useProjects } from '@/hooks/use-lists';
import { countNotes } from '@/lib/api';

export function NoteListPage() {
  const address = useListAddress('/notes');
  const isArchived = address.get('view') === 'archived';
  const view = isArchived ? 'archived' : 'active';
  const projects = useProjects();
  const areas = useAreas();
  const queries = [projects, areas];

  // Anything in the address that is not one of the choices is ignored.
  const find = (name: 'project' | 'area') =>
    findPlace(
      filterOptions(name, (name === 'project' ? projects : areas).data ?? [], {
        currentId: address.get(name),
        hasNone: true,
      }),
      address.get(name),
    );
  const projectId = find('project');
  const areaId = find('area');
  const count = useFilterCounts(
    'notes',
    { view, projectId, areaId },
    countNotes,
    {
      enabled: projects.data !== undefined && areas.data !== undefined,
    },
  );

  return (
    <ListPage
      title="Notes"
      createButton={
        projects.data &&
        areas.data && (
          <CreateNote
            projectId={projectId}
            areaId={areaId}
            projects={projects.data}
            areas={areas.data}
          />
        )
      }
      filters={
        projects.data &&
        areas.data && (
          <>
            <PlaceFilterSelect
              name="project"
              count={count('project')}
              hasNone
              items={projects.data}
              value={projectId ?? null}
              onChange={(id) => address.set('project', id)}
            />
            <PlaceFilterSelect
              name="area"
              count={count('area')}
              hasNone
              items={areas.data}
              value={areaId ?? null}
              onChange={(id) => address.set('area', id)}
            />
          </>
        )
      }
      tabs={archiveTabs(address, isArchived)}
    >
      {projects.data && areas.data ? (
        <NoteTable
          key={view}
          query={{ view, projectId, areaId }}
          projects={projects.data}
          areas={areas.data}
          empty={projectId || areaId ? NO_MATCHES : emptyNotes(view)}
        />
      ) : queries.some((query) => query.error) ? (
        <LoadError title="Could not load your notes" queries={queries} />
      ) : (
        <ListSkeleton label="Loading notes" />
      )}
    </ListPage>
  );
}
