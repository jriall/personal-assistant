'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CreateTask } from '@/components/create-task';
import { LoadError } from '@/components/load-error';
import { TaskTable } from '@/components/task-table';
import { Skeleton } from '@/components/ui/skeleton';
import { useAreas, useProjects } from '@/hooks/use-lists';
import { listTasks } from '@/lib/api';
import { actionForNewTask, findView, views } from '@/lib/tasks';

export function TaskPage() {
  const { view, empty } = findView(useSearchParams().get('view'));
  const tasks = useQuery({
    queryKey: ['tasks', view],
    queryFn: () => listTasks(view),
  });
  const projects = useProjects();
  const areas = useAreas();
  const queries = [tasks, projects, areas];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Tasks</h1>
        {projects.data && areas.data && (
          <CreateTask
            action={actionForNewTask(view)}
            projects={projects.data}
            areas={areas.data}
          />
        )}
      </div>
      <nav aria-label="Task lists" className="flex gap-1 border-b">
        {views.map((tab) => (
          <Link
            key={tab.view}
            href={`/tasks?view=${tab.view}`}
            aria-current={tab.view === view ? 'page' : undefined}
            className="-mb-px border-b-2 border-transparent px-3 py-2 text-sm text-muted-foreground hover:text-foreground aria-[current=page]:border-foreground aria-[current=page]:text-foreground"
          >
            {tab.label}
          </Link>
        ))}
      </nav>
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
        <div role="status" aria-label="Loading tasks" className="space-y-3">
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
        </div>
      )}
    </div>
  );
}
