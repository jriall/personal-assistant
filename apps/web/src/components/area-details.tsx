'use client';

import { ArchiveAreaButton, AreaNameCell } from '@/components/area-cells';
import { BookTable } from '@/components/book-table';
import { CreateBook } from '@/components/create-book';
import { CreateProject } from '@/components/create-project';
import { CreateTask } from '@/components/create-task';
import { Description } from '@/components/description';
import {
  DetailsPage,
  DetailsSkeleton,
  NotFound,
  Section,
  TabTitle,
} from '@/components/details-page';
import { FilteredTaskTable } from '@/components/filtered-task-table';
import { LoadError } from '@/components/load-error';
import { NoteSection } from '@/components/note-section';
import { ProjectTable } from '@/components/project-table';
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
        cover={{ kind: 'area', item: area }}
        title={<AreaNameCell area={area} className="font-semibold" />}
        archiveButton={<ArchiveAreaButton area={area} />}
        times={area}
        hasLists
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
            isInArea
            // Each list on the page is sorted separately.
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
          <FilteredTaskTable {...lists} item="area" place={{ areaId: id }} />
        </Section>
        <NoteSection
          {...lists}
          item="area"
          place={{ areaId: id }}
          canAdd={canAdd}
        />
        <Section
          title="Books"
          createButton={
            canAdd && (
              <CreateBook
                status="want_to_read"
                areaId={id}
                areas={lists.areas}
              />
            )
          }
        >
          <BookTable
            query={{ view: 'active', areaId: id }}
            areas={lists.areas}
            sortParams={{ sort: 'bookSort', direction: 'bookDirection' }}
            isPlainWhenEmpty
            empty="No books in this area."
          />
        </Section>
        <Section title="Description">
          <Description kind="area" item={area} />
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
