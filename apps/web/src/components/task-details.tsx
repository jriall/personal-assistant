'use client';

import type { Area, Project, Task } from '@personal-assistant/api-client';
import { RequestError } from '@personal-assistant/shared';
import { useQuery } from '@tanstack/react-query';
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
      <Description kind="task" item={task} />
    </DetailsPage>
  );
}
