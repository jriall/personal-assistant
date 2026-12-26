'use client';

import { useSearchParams } from 'next/navigation';
import { CreateProject } from '@/components/create-project';
import { archiveTabs, ListPage, ListSkeleton } from '@/components/list-page';
import { LoadError } from '@/components/load-error';
import { ProjectTable } from '@/components/project-table';
import { useAreas, useProjects } from '@/hooks/use-lists';

export function ProjectListPage() {
  const isArchived = useSearchParams().get('view') === 'archived';
  const projects = useProjects();
  const areas = useAreas();
  const queries = [projects, areas];

  return (
    <ListPage
      title="Projects"
      createButton={areas.data && <CreateProject areas={areas.data} />}
      tabs={archiveTabs('/projects', isArchived)}
    >
      {projects.data && areas.data ? (
        <ProjectTable
          key={String(isArchived)}
          projects={projects.data.filter(
            ({ archivedAt }) => (archivedAt !== null) === isArchived,
          )}
          areas={areas.data}
          empty={isArchived ? 'Nothing is archived.' : 'No projects yet.'}
        />
      ) : queries.some((query) => query.error) ? (
        <LoadError title="Could not load your projects" queries={queries} />
      ) : (
        <ListSkeleton label="Loading projects" />
      )}
    </ListPage>
  );
}
