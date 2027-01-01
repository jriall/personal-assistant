'use client';

import { CreateTask } from '@/components/create-task';
import { Description } from '@/components/description';
import {
  DetailsPage,
  DetailsSkeleton,
  NotFound,
  Property,
  Section,
  TabTitle,
} from '@/components/details-page';
import { FilteredTaskTable } from '@/components/filtered-task-table';
import { LoadError } from '@/components/load-error';
import { NoteSection } from '@/components/note-section';
import {
  ArchiveProjectButton,
  ProjectAreaCell,
  ProjectDueDateCell,
  ProjectNameCell,
  ProjectStatusCell,
} from '@/components/project-cells';
import { PlaceLink } from '@/components/place-link';
import { useAreas, useProjects } from '@/hooks/use-lists';

export function ProjectDetails({ id }: { id: string }) {
  const projects = useProjects();
  const areas = useAreas();

  // The list holds every project, so there is no need to ask for this one.
  const project = projects.data?.find((candidate) => candidate.id === id);
  if (projects.data && !project) return <NotFound item="project" />;
  if (project && areas.data) {
    return (
      <DetailsPage
        item="project"
        name={project.name}
        cover={{ kind: 'project', item: project }}
        title={<ProjectNameCell project={project} className="font-semibold" />}
        times={project}
        hasLists
        archiveButton={<ArchiveProjectButton project={project} />}
        properties={
          <>
            <Property name="Status">
              <ProjectStatusCell project={project} />
            </Property>
            <Property name="Due date">
              <ProjectDueDateCell project={project} isFull />
            </Property>
            <Property name="Area">
              <ProjectAreaCell project={project} areas={areas.data} />
              <PlaceLink kind="areas" id={project.areaId} items={areas.data} />
            </Property>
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
          <FilteredTaskTable
            item="project"
            place={{ projectId: id }}
            projects={projects.data ?? []}
            areas={areas.data}
          />
        </Section>
        <NoteSection
          item="project"
          place={{ projectId: id }}
          canAdd={project.archivedAt === null}
          projects={projects.data ?? []}
          areas={areas.data}
        />
        <Section title="Description">
          <Description kind="project" item={project} />
        </Section>
      </DetailsPage>
    );
  }
  const queries = [projects, areas];
  return queries.some((query) => query.error) ? (
    <>
      <TabTitle item="project" />
      <LoadError title="Could not load the project" queries={queries} />
    </>
  ) : (
    <DetailsSkeleton item="project" />
  );
}
