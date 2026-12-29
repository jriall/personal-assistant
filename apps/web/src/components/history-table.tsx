import type { ListTasks, Task } from '@personal-assistant/api-client';
import {
  EMPTY,
  formatDate,
  statusColors,
  statusLabels,
} from '@personal-assistant/shared';
import { ItemRow, ItemTable, type Column } from '@/components/item-table';
import { Pill } from '@/components/pill';
import { FinishedOnCell } from '@/components/task-cells';
import { listTasks } from '@/lib/api';

// Always the latest first, so it cannot be sorted.
const columns: Column<never>[] = [
  { label: 'Title' },
  { label: 'Scheduled for', width: 'w-40', isNamedOnCard: true },
  { label: 'Status', width: 'w-32' },
  { label: 'Finished on', width: 'w-40', isNamedOnCard: true },
];

/** What a recurring task has already done or skipped. */
export function HistoryTable({ recurringTaskId }: { recurringTaskId: string }) {
  const query: ListTasks = { recurringTaskId, status: ['done', 'not_doing'] };
  return (
    <ItemTable
      name="tasks"
      queryKey={['tasks', query]}
      list={(options) => listTasks({ ...query, ...options })}
      columns={columns}
      empty="Nothing has been finished yet."
      isPlainWhenEmpty
    >
      {(task: Task) => (
        <ItemRow
          key={task.id}
          name={task.title}
          description={task.description}
          address={`/tasks/${task.id}`}
          cells={[
            <span key="title" className="font-medium wrap-anywhere">
              {task.title}
            </span>,
            task.recurrence ? formatDate(task.recurrence.scheduledOn) : EMPTY,
            <Pill key="status" color={statusColors[task.status]}>
              {statusLabels[task.status]}
            </Pill>,
            <FinishedOnCell key="finished" task={task} />,
          ]}
          archiveButton={null}
        />
      )}
    </ItemTable>
  );
}
