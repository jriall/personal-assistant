'use client';

import type { TaskView } from '@personal-assistant/api-client';
import {
  actionForNewTask,
  findView,
  NO_MATCHES,
  views,
} from '@personal-assistant/shared';
import { ArchiveIcon, CircleCheckIcon, type LucideIcon } from 'lucide-react';
import { CreateTask } from '@/components/create-task';
import { PlaceFilterSelect } from '@/components/filter-select';
import { ListPage, ListSkeleton } from '@/components/list-page';
import { LoadError } from '@/components/load-error';
import { TaskTable } from '@/components/task-table';
import { useListAddress } from '@/hooks/use-list-address';
import { useAreas, useProjects } from '@/hooks/use-lists';

const icons: Partial<Record<TaskView, LucideIcon>> = {
  completed: CircleCheckIcon,
  archived: ArchiveIcon,
};

export function TaskListPage() {
  const address = useListAddress('/tasks');
  const { view, empty } = findView(address.get('view'));
  const projects = useProjects();
  const areas = useAreas();

  // Anything in the address that is not a known project or area is ignored.
  const project = projects.data?.find(
    ({ id }) => id === address.get('project'),
  );
  const area = areas.data?.find(({ id }) => id === address.get('area'));
  const isFiltered = project !== undefined || area !== undefined;
  const queries = [projects, areas];

  return (
    <ListPage
      title="Tasks"
      createButton={
        projects.data &&
        areas.data && (
          <CreateTask
            action={actionForNewTask(view)}
            projectId={project?.id}
            areaId={area?.id}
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
              items={projects.data}
              value={project?.id ?? null}
              onChange={(id) => address.set('project', id)}
            />
            <PlaceFilterSelect
              name="area"
              items={areas.data}
              value={area?.id ?? null}
              onChange={(id) => address.set('area', id)}
            />
          </>
        )
      }
      tabs={views.map((tab) => ({
        label: tab.label,
        address: address.withParam('view', tab.view),
        isCurrent: tab.view === view,
        icon: icons[tab.view],
        startsRight: tab.view === 'completed',
      }))}
    >
      {projects.data && areas.data ? (
        <TaskTable
          key={view}
          query={{ view, projectId: project?.id, areaId: area?.id }}
          projects={projects.data}
          areas={areas.data}
          empty={isFiltered ? NO_MATCHES : empty}
        />
      ) : queries.some((query) => query.error) ? (
        <LoadError title="Could not load your tasks" queries={queries} />
      ) : (
        <ListSkeleton label="Loading tasks" />
      )}
    </ListPage>
  );
}
