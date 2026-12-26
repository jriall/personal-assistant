'use client';

import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { CreateTask } from '@/components/create-task';
import { ListPage, ListSkeleton } from '@/components/list-page';
import { LoadError } from '@/components/load-error';
import { TaskTable } from '@/components/task-table';
import { useAreas, useProjects } from '@/hooks/use-lists';
import { listTasks } from '@/lib/api';
import { actionForNewTask, findView, views } from '@/lib/tasks';

export function TaskListPage() {
  const { view, empty } = findView(useSearchParams().get('view'));
  const tasks = useQuery({
    queryKey: ['tasks', view],
    queryFn: () => listTasks({ view }),
  });
  const projects = useProjects();
  const areas = useAreas();
  const queries = [tasks, projects, areas];

  return (
    <ListPage
      title="Tasks"
      createButton={
        projects.data &&
        areas.data && (
          <CreateTask
            action={actionForNewTask(view)}
            projects={projects.data}
            areas={areas.data}
          />
        )
      }
      tabs={views.map((tab) => ({
        label: tab.label,
        address: `/tasks?view=${tab.view}`,
        isCurrent: tab.view === view,
      }))}
    >
      {tasks.data && projects.data && areas.data ? (
        <TaskTable
          key={view}
          tasks={tasks.data}
          projects={projects.data}
          areas={areas.data}
          empty={empty}
        />
      ) : queries.some((query) => query.error) ? (
        <LoadError title="Could not load your tasks" queries={queries} />
      ) : (
        <ListSkeleton label="Loading tasks" />
      )}
    </ListPage>
  );
}
