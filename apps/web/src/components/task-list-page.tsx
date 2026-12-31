'use client';

import type { TaskView } from '@personal-assistant/api-client';
import {
  actionForNewTask,
  findView,
  NO_MATCHES,
  views,
} from '@personal-assistant/shared';
import {
  ArchiveIcon,
  CircleCheckIcon,
  RepeatIcon,
  type LucideIcon,
} from 'lucide-react';
import { CreateTask } from '@/components/create-task';
import { PlaceFilterSelect } from '@/components/filter-select';
import { ListPage, ListSkeleton } from '@/components/list-page';
import { LoadError } from '@/components/load-error';
import { RecurringTaskLists } from '@/components/recurring-task-table';
import { TaskTable } from '@/components/task-table';
import { useFilterCounts } from '@/hooks/use-filter-counts';
import { useListAddress } from '@/hooks/use-list-address';
import { useAreas, useProjects } from '@/hooks/use-lists';
import { useStartsNew } from '@/hooks/use-starts-new';
import { countTasks } from '@/lib/api';

const RECURRING = 'recurring';

const icons: Partial<Record<TaskView, LucideIcon>> = {
  completed: CircleCheckIcon,
  archived: ArchiveIcon,
};

export function TaskListPage() {
  const address = useListAddress('/tasks');
  const startsNew = useStartsNew();
  const { view, empty } = findView(address.get('view'));
  // Not one of the shared views, because the API lists them separately.
  const isRecurring = address.get('view') === RECURRING;
  const projects = useProjects();
  const areas = useAreas();

  // Anything in the address that is not a known project or area is ignored.
  const project = projects.data?.find(
    ({ id }) => id === address.get('project'),
  );
  const area = areas.data?.find(({ id }) => id === address.get('area'));
  const isFiltered = project !== undefined || area !== undefined;
  const queries = [projects, areas];
  const count = useFilterCounts(
    'tasks',
    { view, projectId: project?.id, areaId: area?.id },
    countTasks,
    {
      enabled:
        !isRecurring && projects.data !== undefined && areas.data !== undefined,
    },
  );

  const tabs = views.map((tab) => ({
    label: tab.label,
    address: address.withParam('view', tab.view),
    isCurrent: !isRecurring && tab.view === view,
    icon: icons[tab.view],
    startsRight: tab.view === 'completed',
  }));
  const firstOnRight = tabs.findIndex(({ startsRight }) => startsRight);

  return (
    <ListPage
      title="Tasks"
      createButton={
        projects.data &&
        areas.data && (
          <CreateTask
            startsOpen={startsNew}
            action={actionForNewTask(view)}
            // The tab of recurring tasks does not have the filters.
            projectId={isRecurring ? null : project?.id}
            areaId={isRecurring ? null : area?.id}
            repeats={isRecurring}
            projects={projects.data}
            areas={areas.data}
          />
        )
      }
      filters={
        !isRecurring && projects.data && areas.data ? (
          <>
            <PlaceFilterSelect
              name="project"
              count={count('project')}
              items={projects.data}
              value={project?.id ?? null}
              onChange={(id) => address.set('project', id)}
            />
            <PlaceFilterSelect
              name="area"
              count={count('area')}
              items={areas.data}
              value={area?.id ?? null}
              onChange={(id) => address.set('area', id)}
            />
          </>
        ) : null
      }
      tabs={[
        ...tabs.slice(0, firstOnRight),
        {
          label: 'Recurring',
          address: address.withParam('view', RECURRING),
          isCurrent: isRecurring,
          icon: RepeatIcon,
        },
        ...tabs.slice(firstOnRight),
      ]}
    >
      {isRecurring ? (
        <RecurringTaskLists />
      ) : projects.data && areas.data ? (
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
