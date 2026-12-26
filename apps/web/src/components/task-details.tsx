'use client';

import type { Area, Project, Task } from '@personal-assistant/api-client';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { LoadError } from '@/components/load-error';
import {
  ActionCell,
  ArchiveButton,
  AreaCell,
  DueDateCell,
  PriorityCell,
  ProjectCell,
  StatusCell,
  TitleCell,
} from '@/components/task-cells';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useAreas, useProjects } from '@/hooks/use-lists';
import { useUpdateTask } from '@/hooks/use-task-mutations';
import { getTask, RequestError } from '@/lib/api';
import { formatTime } from '@/lib/tasks';

export function TaskDetails({ id }: { id: string }) {
  const task = useQuery({
    queryKey: ['tasks', id],
    queryFn: () => getTask(id),
  });
  const projects = useProjects();
  const areas = useAreas();
  const queries = [task, projects, areas];

  if (task.data && projects.data && areas.data) {
    return (
      <Details task={task.data} projects={projects.data} areas={areas.data} />
    );
  }
  // An address that is not an ID at all is a bad request.
  if (
    task.error instanceof RequestError &&
    [400, 404].includes(task.error.status)
  ) {
    return (
      <div className="flex flex-col items-start gap-3">
        <h1 className="text-2xl font-semibold">Task not found</h1>
        <Link href="/tasks" className="underline underline-offset-4">
          Go to your tasks
        </Link>
      </div>
    );
  }
  if (queries.some((query) => query.error)) {
    return <LoadError title="Could not load the task" queries={queries} />;
  }
  return (
    <div role="status" aria-label="Loading task" className="space-y-4">
      <Skeleton className="h-9 w-80" />
      <Skeleton className="h-60 w-96" />
    </div>
  );
}

function Details({
  task,
  projects,
  areas,
}: {
  task: Task;
  projects: Project[];
  areas: Area[];
}) {
  return (
    <article className="flex max-w-3xl flex-col gap-8">
      <div className="flex items-start justify-between gap-4">
        <h1 className="min-w-0 flex-1 text-2xl">
          <TitleCell task={task} className="font-semibold" />
        </h1>
        <ArchiveButton task={task} />
      </div>
      <dl className="grid grid-cols-[8rem_1fr] items-center gap-y-2 text-sm">
        <Property name="Action">
          <ActionCell task={task} />
        </Property>
        <Property name="Status">
          <StatusCell task={task} />
        </Property>
        <Property name="Priority">
          <PriorityCell task={task} />
        </Property>
        <Property name="Due date">
          <DueDateCell task={task} />
        </Property>
        <Property name="Project">
          <ProjectCell task={task} projects={projects} />
        </Property>
        <Property name="Area">
          <AreaCell task={task} areas={areas} />
        </Property>
        <Property name="Created">{formatTime(task.createdAt)}</Property>
        <Property name="Updated">{formatTime(task.updatedAt)}</Property>
        {task.completedAt && (
          <Property name="Completed">{formatTime(task.completedAt)}</Property>
        )}
        {task.archivedAt && (
          <Property name="Archived">{formatTime(task.archivedAt)}</Property>
        )}
      </dl>
      <Description task={task} />
    </article>
  );
}

const Property = ({
  name,
  children,
}: {
  name: string;
  children: ReactNode;
}) => (
  <>
    <dt className="text-muted-foreground">{name}</dt>
    <dd className="flex min-h-8 min-w-0 items-center">{children}</dd>
  </>
);

function Description({ task }: { task: Task }) {
  /** Null while there is nothing unsaved. */
  const [draft, setDraft] = useState<string | null>(null);
  const save = useUpdateTask(task, 'description');

  function onBlur() {
    if (draft === null || save.isPending) return;
    const description = draft.trim() || null;
    if (description === task.description) setDraft(null);
    // After a failure, the typed text stays.
    else save.mutate({ description }, { onSuccess: () => setDraft(null) });
  }

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor="description">Description</Label>
      <Textarea
        id="description"
        maxLength={10_000}
        className="min-h-32"
        readOnly={save.isPending}
        value={draft ?? task.description ?? ''}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={onBlur}
      />
    </div>
  );
}
