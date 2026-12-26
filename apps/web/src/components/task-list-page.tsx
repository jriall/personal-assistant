'use client';

import { useQuery } from '@tanstack/react-query';
import { CreateTask } from '@/components/create-task';
import { FilterSelect } from '@/components/filter-select';
import { ListPage, ListSkeleton } from '@/components/list-page';
import { LoadError } from '@/components/load-error';
import { TaskTable } from '@/components/task-table';
import { useListAddress } from '@/hooks/use-list-address';
import { useAreas, useProjects } from '@/hooks/use-lists';
import { listTasks } from '@/lib/api';
import { NO_MATCHES } from '@/lib/options';
import { actionForNewTask, findView, views } from '@/lib/tasks';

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
  const mayBeFiltered =
    address.get('project') !== null || address.get('area') !== null;

  const query = { view, projectId: project?.id, areaId: area?.id };
  const tasks = useQuery({
    queryKey: ['tasks', query],
    queryFn: () => listTasks(query),
    enabled:
      !mayBeFiltered ||
      (projects.data !== undefined && areas.data !== undefined),
  });
  const queries = [tasks, projects, areas];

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
            <FilterSelect
              name="project"
              items={projects.data}
              value={project?.id ?? null}
              onChange={(id) => address.set('project', id)}
            />
            <FilterSelect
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
        startsRight: tab.view === 'completed',
      }))}
    >
      {tasks.data && projects.data && areas.data ? (
        <TaskTable
          key={view}
          tasks={tasks.data}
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
