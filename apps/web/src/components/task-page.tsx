'use client';

import type { Task } from '@personal-assistant/api-client';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AddTask } from '@/components/add-task';
import { ErrorAlert } from '@/components/error-alert';
import { TaskTable } from '@/components/task-table';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { listAreas, listProjects, listTasks } from '@/lib/api';
import { findView, views } from '@/lib/tasks';

/** A new scheduled task needs a due date, which this form cannot ask for. */
const actionForNewTask = (view: string): Task['action'] =>
  view === 'next' || view === 'waiting' || view === 'someday' ? view : 'inbox';

export function TaskPage() {
  const { view, empty } = findView(useSearchParams().get('view'));
  const tasks = useQuery({
    queryKey: ['tasks', view],
    queryFn: () => listTasks(view),
  });
  const projects = useQuery({ queryKey: ['projects'], queryFn: listProjects });
  const areas = useQuery({ queryKey: ['areas'], queryFn: listAreas });
  const queries = [tasks, projects, areas];
  const error = queries.find((query) => query.error)?.error ?? null;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Tasks</h1>
      <AddTask action={actionForNewTask(view)} />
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
      ) : error ? (
        <div className="flex flex-col items-start gap-3">
          <ErrorAlert title="Could not load your tasks" error={error} />
          <Button
            variant="outline"
            disabled={queries.some((query) => query.isFetching)}
            onClick={() =>
              queries
                .filter((query) => query.error)
                .forEach((query) => void query.refetch())
            }
          >
            Try again
          </Button>
        </div>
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
