'use client';

import type {
  Area,
  Project,
  RecurringTask,
} from '@personal-assistant/api-client';
import {
  actionColors,
  actionLabels,
  daysAway,
  describeSchedule,
  EMPTY,
  formatDate,
  RequestError,
  upcomingDate,
  upcomingDue,
} from '@personal-assistant/shared';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import {
  DetailsPage,
  DetailsSkeleton,
  NotFound,
  Property,
  Section,
  TabTitle,
  Times,
} from '@/components/details-page';
import { HistoryTable } from '@/components/history-table';
import { LoadError } from '@/components/load-error';
import { Pill } from '@/components/pill';
import { RecurringTaskButtons } from '@/components/recurring-task-buttons';
import { RecurringTaskForm } from '@/components/recurring-task-form';
import { NextDue } from '@/components/recurring-task-table';
import { useAreas, useProjects } from '@/hooks/use-lists';
import { getRecurringTask } from '@/lib/api';

export function RecurringTaskDetails({ id }: { id: string }) {
  const recurring = useQuery({
    queryKey: ['recurring-tasks', id],
    queryFn: () => getRecurringTask(id),
  });
  const projects = useProjects();
  const areas = useAreas();
  const queries = [recurring, projects, areas];

  if (recurring.data && projects.data && areas.data) {
    return (
      <Details
        key={id}
        recurring={recurring.data}
        projects={projects.data}
        areas={areas.data}
      />
    );
  }
  // An address that is not an ID at all is a bad request.
  if (
    recurring.error instanceof RequestError &&
    [400, 404].includes(recurring.error.status)
  ) {
    return <NotFound item="recurring task" />;
  }
  if (queries.some((query) => query.error)) {
    return (
      <>
        <TabTitle item="recurring task" />
        <LoadError
          title="Could not load the recurring task"
          queries={queries}
        />
      </>
    );
  }
  return <DetailsSkeleton item="recurring task" />;
}

function Details({
  recurring,
  projects,
  areas,
}: {
  recurring: RecurringTask;
  projects: Project[];
  areas: Area[];
}) {
  return (
    <DetailsPage
      item="recurring task"
      name={recurring.title}
      title={
        <span className="font-semibold wrap-anywhere">{recurring.title}</span>
      }
      archiveButton={<RecurringTaskButtons recurring={recurring} />}
      properties={
        <>
          <Property name="Repeats">
            {describeSchedule(recurring.schedule)}
          </Property>
          <Property name="State">
            {recurring.archivedAt ? (
              <Pill color="grey">Stopped</Pill>
            ) : recurring.pausedAt ? (
              <Pill color="amber">Paused</Pill>
            ) : (
              <Pill color="green">Active</Pill>
            )}
          </Property>
          <Property name="Last done">
            {recurring.lastDoneOn
              ? `${formatDate(recurring.lastDoneOn)}, ${daysAway(recurring.lastDoneOn)}`
              : EMPTY}
          </Property>
          {/* Being stopped is shown by its state, not as archived. */}
          <Times item={{ ...recurring, archivedAt: null }} />
        </>
      }
    >
      <Section title="Upcoming task">
        <Upcoming recurring={recurring} />
      </Section>
      <Section title="History">
        <HistoryTable recurringTaskId={recurring.id} />
      </Section>
      <Section title="Settings">
        <RecurringTaskForm
          recurring={recurring}
          projects={projects}
          areas={areas}
        />
      </Section>
    </DetailsPage>
  );
}

function Upcoming({ recurring }: { recurring: RecurringTask }) {
  const { upcoming, archivedAt } = recurring;
  if (!upcoming) {
    return (
      <p className="text-sm text-muted-foreground">
        {archivedAt
          ? 'There is none, because this has stopped.'
          : 'It is hidden while this is paused.'}
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <Link
        href={`/tasks/${upcoming.taskId}`}
        className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border bg-card px-4 py-3 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="font-medium underline underline-offset-4">
          Open the task
        </span>
        <NextDue recurring={recurring} isFull />
        {/* What is late already says by how much. */}
        {!upcomingDue(upcoming).urgency && (
          <span className="text-sm text-muted-foreground">
            {daysAway(upcomingDate(upcoming))}
          </span>
        )}
        <span className="ml-auto">
          <Pill color={actionColors[upcoming.action]}>
            {actionLabels[upcoming.action]}
          </Pill>
        </span>
      </Link>
      {archivedAt && (
        <p className="text-sm text-muted-foreground">
          This is the last one, because the recurring task has stopped.
        </p>
      )}
    </div>
  );
}
