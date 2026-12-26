'use client';

import type { Area, Project, Task } from '@personal-assistant/api-client';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import {
  DetailsPage,
  DetailsSkeleton,
  NotFound,
  Property,
  TabTitle,
  Times,
} from '@/components/details-page';
import { LoadError } from '@/components/load-error';
import {
  ActionCell,
  ArchiveTaskButton,
  AreaCell,
  DueDateCell,
  PriorityCell,
  ProjectCell,
  StatusCell,
  TitleCell,
} from '@/components/task-cells';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useAreas, useProjects } from '@/hooks/use-lists';
import { useUpdateTask } from '@/hooks/use-task-mutations';
import { getTask, RequestError } from '@/lib/api';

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
    return <NotFound item="task" />;
  }
  if (queries.some((query) => query.error)) {
    return (
      <>
        <TabTitle item="task" />
        <LoadError title="Could not load the task" queries={queries} />
      </>
    );
  }
  return <DetailsSkeleton item="task" />;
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
    <DetailsPage
      item="task"
      name={task.title}
      title={<TitleCell task={task} className="font-semibold" />}
      archiveButton={<ArchiveTaskButton task={task} />}
      properties={
        <>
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
          <Times item={task} />
        </>
      }
    >
      <Description task={task} />
    </DetailsPage>
  );
}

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
    <div className="flex max-w-3xl flex-col gap-2">
      <Label htmlFor="description" className="text-2xl font-semibold">
        Description
      </Label>
      <Textarea
        id="description"
        maxLength={10_000}
        placeholder="Add a description"
        // Reads as part of the page until it is being edited.
        className="-mx-2.5 min-h-32 w-[calc(100%+1.25rem)] resize-none border-transparent bg-transparent md:text-base hover:not-focus:bg-muted focus:bg-card"
        readOnly={save.isPending}
        value={draft ?? task.description ?? ''}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={onBlur}
      />
    </div>
  );
}
