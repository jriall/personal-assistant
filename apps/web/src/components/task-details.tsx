'use client';

import type { Area, Project, Task } from '@personal-assistant/api-client';
import {
  daysAway,
  EMPTY,
  formatDate,
  RequestError,
} from '@personal-assistant/shared';
import { useQuery } from '@tanstack/react-query';
import { redirect } from 'next/navigation';
import { Description } from '@/components/description';
import {
  DetailsPage,
  DetailsSkeleton,
  NotFound,
  Property,
  TabTitle,
  Times,
} from '@/components/details-page';
import { LoadError } from '@/components/load-error';
import { PlaceLink } from '@/components/place-link';
import { RecurrenceNotes, SkipButton } from '@/components/recurrence-notes';
import { RepeatProperty } from '@/components/repeat-property';
import {
  ActionCell,
  ArchiveTaskButton,
  AreaCell,
  DueDateCell,
  FinishedOnCell,
  PriorityCell,
  ProjectCell,
  StatusCell,
  TitleCell,
} from '@/components/task-cells';
import { useAreas, useProjects } from '@/hooks/use-lists';
import { getTask } from '@/lib/api';

export function TaskDetails({ id }: { id: string }) {
  const task = useQuery({
    queryKey: ['tasks', id],
    queryFn: () => getTask(id),
  });
  const projects = useProjects();
  const areas = useAreas();
  const queries = [task, projects, areas];

  // An address that is not an ID at all is a bad request. Pausing a recurring
  // task hides its upcoming one, which may already have been loaded.
  if (
    task.error instanceof RequestError &&
    [400, 404].includes(task.error.status)
  ) {
    const recurringId = task.data?.recurrence?.recurringTaskId;
    if (recurringId) redirect(`/recurring-tasks/${recurringId}`);
    return <NotFound item="task" />;
  }
  if (task.data && projects.data && areas.data) {
    return (
      <Details task={task.data} projects={projects.data} areas={areas.data} />
    );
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
  const { recurrence, completedAt } = task;
  const openRecurrence = completedAt === null ? recurrence : null;
  return (
    <DetailsPage
      item="task"
      name={task.title}
      title={<TitleCell task={task} className="font-semibold" />}
      archiveButton={
        <div className="flex gap-2">
          {openRecurrence && <SkipButton task={task} />}
          <ArchiveTaskButton task={task} />
        </div>
      }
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
            <DueDateCell task={task} isFull />
          </Property>
          {task.finishedOn && (
            <Property name={task.status === 'done' ? 'Done on' : 'Skipped on'}>
              <FinishedOnCell task={task} />
            </Property>
          )}
          <RepeatProperty task={task} />
          {openRecurrence && (
            <Property name="Last done">
              {openRecurrence.lastDoneOn
                ? `${formatDate(openRecurrence.lastDoneOn)}, ${daysAway(openRecurrence.lastDoneOn)}`
                : EMPTY}
            </Property>
          )}
          <Property name="Project">
            <ProjectCell task={task} projects={projects} />
            <PlaceLink kind="projects" id={task.projectId} items={projects} />
          </Property>
          <Property name="Area">
            <AreaCell task={task} areas={areas} />
            <PlaceLink kind="areas" id={task.areaId} items={areas} />
          </Property>
          <Times item={task} />
        </>
      }
    >
      {openRecurrence && <RecurrenceNotes recurrence={openRecurrence} />}
      <Description kind="task" item={task} />
    </DetailsPage>
  );
}
