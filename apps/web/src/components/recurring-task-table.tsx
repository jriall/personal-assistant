import type { ItemView, RecurringTask } from '@personal-assistant/api-client';
import {
  actionColors,
  actionLabels,
  describeSchedule,
  EMPTY,
  formatDate,
  fromDate,
  upcomingDue,
} from '@personal-assistant/shared';
import { useQuery } from '@tanstack/react-query';
import { Section } from '@/components/details-page';
import { DueDate } from '@/components/due-date';
import { ItemRow, ItemTable, type Column } from '@/components/item-table';
import { OptionLabel } from '@/components/option-select';
import { Pill } from '@/components/pill';
import { RestoreButton } from '@/components/recurring-task-buttons';
import { listRecurringTasks } from '@/lib/api';

// The API's own order is the next due first, and there is no other. The columns
// of both lists line up.
const activeColumns: Column<never>[] = [
  { label: 'Title' },
  { label: 'Repeats', width: 'w-72' },
  { label: 'Next due', width: 'w-48', isNamedOnCard: true },
  { label: 'List', width: 'w-32' },
  { label: 'Last done', width: 'w-36', isNamedOnCard: true },
];

const stoppedColumns: Column<never>[] = [
  { label: 'Title' },
  { label: 'Repeated', width: 'w-72' },
  { label: 'Last one due', width: 'w-48', isNamedOnCard: true },
  { label: 'Stopped', width: 'w-32', isNamedOnCard: true },
  { label: 'Last done', width: 'w-36', isNamedOnCard: true },
];

/** Recurring tasks, with those that have stopped below the others. */
export function RecurringTaskLists() {
  // Only for the total, to leave the heading out when there are none.
  const stopped = useQuery({
    queryKey: ['recurring-tasks', 'stopped count'],
    queryFn: () =>
      listRecurringTasks({ view: 'archived', limit: 1, offset: 0 }),
  });
  const total = stopped.data?.total ?? 0;
  return (
    <div className="flex flex-col gap-10">
      <RecurringTaskTable
        view="active"
        columns={activeColumns}
        empty="Nothing is repeating. Choose Repeat when you add a task."
      />
      {/* If the total cannot be loaded, the table says why. */}
      {(total > 0 || stopped.error) && (
        <Section title={total > 0 ? `Stopped (${total})` : 'Stopped'}>
          <RecurringTaskTable
            view="archived"
            columns={stoppedColumns}
            empty="None have stopped."
          />
        </Section>
      )}
    </div>
  );
}

/** Recurring tasks, which are changed on their own page. */
const RecurringTaskTable = ({
  view,
  columns,
  empty,
}: {
  /** Archived ones have stopped. */
  view: ItemView;
  columns: Column<never>[];
  empty: string;
}) => (
  <ItemTable
    name="recurring tasks"
    queryKey={['recurring-tasks', { view }]}
    list={(options) => listRecurringTasks({ view, ...options })}
    columns={columns}
    empty={empty}
    isPlainWhenEmpty={view === 'archived'}
  >
    {(recurring) => {
      const { upcoming, archivedAt, lastDoneOn } = recurring;
      return (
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
            // One that was paused when it stopped is only shown as stopped.
            archivedAt && !upcoming ? (
              EMPTY
            ) : (
              <NextDue key="next" recurring={recurring} />
            ),
            archivedAt ? (
              formatDate(fromDate(new Date(archivedAt)))
            ) : upcoming ? (
              <OptionLabel
                key="list"
                option={{
                  value: upcoming.action,
                  label: actionLabels[upcoming.action],
                  color: actionColors[upcoming.action],
                }}
                // Where each one starts, so any other list is unusual.
                isQuiet={upcoming.action === 'scheduled'}
              />
            ) : (
              EMPTY
            ),
            lastDoneOn ? formatDate(lastDoneOn) : EMPTY,
          ]}
          archiveButton={
            archivedAt && <RestoreButton recurring={recurring} isIcon />
          }
        />
      );
    }}
  </ItemTable>
);

/** When the upcoming task is due, or why there is none. */
export function NextDue({
  recurring: { upcoming, pausedAt },
  isFull,
}: {
  recurring: RecurringTask;
  isFull?: boolean;
}) {
  if (!upcoming) return pausedAt ? <Pill color="amber">Paused</Pill> : EMPTY;
  return <DueDate due={upcomingDue(upcoming)} isFull={isFull} />;
}
