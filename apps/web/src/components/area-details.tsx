'use client';

import { ArchiveAreaButton, AreaNameCell } from '@/components/area-cells';
import { CreateProject } from '@/components/create-project';
import { CreateTask } from '@/components/create-task';
import {
  DetailsPage,
  DetailsSkeleton,
  NotFound,
  Section,
  TabTitle,
  Times,
} from '@/components/details-page';
import { LoadError } from '@/components/load-error';
import { ProjectTable } from '@/components/project-table';
import { TaskTable } from '@/components/task-table';
import { useAreas, useProjects } from '@/hooks/use-lists';

export function AreaDetails({ id }: { id: string }) {
  const areas = useAreas();
  const projects = useProjects();

  // The list holds every area, so there is no need to ask for this one.
  const area = areas.data?.find((candidate) => candidate.id === id);
  if (areas.data && !area) return <NotFound item="area" />;
  if (area && projects.data) {
    const lists = { projects: projects.data, areas: areas.data ?? [] };
    // Nothing can be added to an archived area.
    const canAdd = area.archivedAt === null;
    return (
      <DetailsPage
        item="area"
        name={area.name}
        title={<AreaNameCell area={area} className="font-semibold" />}
        archiveButton={<ArchiveAreaButton area={area} />}
        properties={<Times item={area} />}
      >
        <Section
          title="Projects"
          createButton={
            canAdd && <CreateProject areas={lists.areas} areaId={id} />
          }
        >
          <ProjectTable
            query={{ view: 'active', areaId: id }}
            areas={lists.areas}
            // The tasks below are sorted separately.
            sortParams={{ sort: 'projectSort', direction: 'projectDirection' }}
            empty="No projects in this area."
          />
        </Section>
        <Section
          title="Tasks"
          createButton={
            canAdd && <CreateTask {...lists} action="inbox" areaId={id} />
          }
        >
          <TaskTable
            {...lists}
            query={{ view: 'active', areaId: id }}
            empty="No tasks in this area."
          />
        </Section>
      </DetailsPage>
    );
  }
  const queries = [areas, projects];
  return queries.some((query) => query.error) ? (
    <>
      <TabTitle item="area" />
      <LoadError title="Could not load the area" queries={queries} />
    </>
  ) : (
    <DetailsSkeleton item="area" />
  );
}
