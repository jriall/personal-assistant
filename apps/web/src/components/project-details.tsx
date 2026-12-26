'use client';

import { CreateTask } from '@/components/create-task';
import {
  DetailsPage,
  DetailsSkeleton,
  NotFound,
  Property,
  Section,
  Times,
} from '@/components/details-page';
import { LoadError } from '@/components/load-error';
import {
  ArchiveProjectButton,
  ProjectAreaCell,
  ProjectNameCell,
} from '@/components/project-cells';
import { TaskTable } from '@/components/task-table';
import { useAreas, useProjects, useTasksIn } from '@/hooks/use-lists';

export function ProjectDetails({ id }: { id: string }) {
  const projects = useProjects();
  const areas = useAreas();
  const tasks = useTasksIn({ projectId: id });

  // The list holds every project, so there is no need to ask for this one.
  const project = projects.data?.find((candidate) => candidate.id === id);
  if (projects.data && !project) return <NotFound item="project" />;
  if (project && areas.data && tasks.data) {
    return (
      <DetailsPage
        title={<ProjectNameCell project={project} className="font-semibold" />}
        archiveButton={<ArchiveProjectButton project={project} />}
        properties={
          <>
            <Property name="Area">
              <ProjectAreaCell project={project} areas={areas.data} />
            </Property>
            <Times item={project} />
          </>
        }
      >
        <Section
          title="Tasks"
          createButton={
            // Nothing can be added to an archived project.
            project.archivedAt === null && (
              <CreateTask
                action="inbox"
                projectId={id}
                projects={projects.data ?? []}
                areas={areas.data}
              />
            )
          }
        >
          <TaskTable
            tasks={tasks.data}
            projects={projects.data ?? []}
            areas={areas.data}
            empty="No tasks in this project."
          />
        </Section>
      </DetailsPage>
    );
  }
  const queries = [projects, areas, tasks];
  return queries.some((query) => query.error) ? (
    <LoadError title="Could not load the project" queries={queries} />
  ) : (
    <DetailsSkeleton label="Loading project" />
  );
}
