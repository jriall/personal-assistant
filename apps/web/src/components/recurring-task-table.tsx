import type {
  ListRecurringTasks,
  RecurringTask,
} from '@personal-assistant/api-client';
import {
  actionColors,
  actionLabels,
  describeSchedule,
  EMPTY,
  formatDate,
  isUpcomingOverdue,
  upcomingDate,
} from '@personal-assistant/shared';
import { ItemRow, ItemTable, type Column } from '@/components/item-table';
import { Pill } from '@/components/pill';
import { listRecurringTasks } from '@/lib/api';
import { cn } from '@/lib/utils';

// The API's own order is the next due first, and there is no other.
const columns: Column<never>[] = [
  { label: 'Title' },
  { label: 'Repeats', width: 'w-72' },
  { label: 'Next due', width: 'w-48' },
  { label: 'List', width: 'w-32' },
  { label: 'Last done', width: 'w-36' },
];

/** Recurring tasks, which are changed on their own page. */
export const RecurringTaskTable = ({
  query,
  empty,
}: {
  query: ListRecurringTasks;
  empty: string;
}) => (
  <ItemTable
    name="recurring tasks"
    queryKey={['recurring-tasks', query]}
    list={(options) => listRecurringTasks({ ...query, ...options })}
    columns={columns}
    empty={empty}
  >
    {(recurring) => (
      <ItemRow
        key={recurring.id}
        name={recurring.title}
        description={recurring.description}
        address={`/recurring-tasks/${recurring.id}`}
        cells={[
          <span key="title" className="font-medium wrap-anywhere">
            {recurring.title}
          </span>,
          <span key="repeats" className="whitespace-normal">
            {describeSchedule(recurring.schedule)}
          </span>,
          <NextDue key="next" recurring={recurring} />,
          recurring.upcoming ? (
            <Pill key="list" color={actionColors[recurring.upcoming.action]}>
              {actionLabels[recurring.upcoming.action]}
            </Pill>
          ) : (
            EMPTY
          ),
          recurring.lastDoneOn ? formatDate(recurring.lastDoneOn) : EMPTY,
        ]}
        archiveButton={null}
      />
    )}
  </ItemTable>
);

/** When the upcoming task is due, or why there is none. */
export function NextDue({
  recurring: { upcoming, pausedAt },
}: {
  recurring: RecurringTask;
}) {
  if (!upcoming) return pausedAt ? <Pill color="amber">Paused</Pill> : EMPTY;
  const isOverdue = isUpcomingOverdue(upcoming);
  return (
    <span className={cn('whitespace-nowrap', isOverdue && 'text-destructive')}>
      {formatDate(upcomingDate(upcoming))}
      {isOverdue && <span className="ml-2 font-medium">Overdue</span>}
    </span>
  );
}
