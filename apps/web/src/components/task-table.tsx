import type {
  Area,
  ListTasks,
  Project,
  TaskSort,
} from '@personal-assistant/api-client';
import { describeSchedule } from '@personal-assistant/shared';
import { DoneButton } from '@/components/done-button';
import { ItemRow, ItemTable, type Column } from '@/components/item-table';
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
import { listTasks } from '@/lib/api';

const columns: Column<TaskSort>[] = [
  { label: 'Title', sortKey: 'title' },
  { label: 'Action', sortKey: 'action', width: 'w-28' },
  { label: 'Status', sortKey: 'status', width: 'w-28' },
  { label: 'Due date', sortKey: 'dueDate', width: 'w-34' },
  { label: 'Priority', sortKey: 'priority', width: 'w-26' },
  { label: 'Project', sortKey: 'project', width: 'w-44', isNamedOnCard: true },
  { label: 'Area', sortKey: 'area', width: 'w-38', isNamedOnCard: true },
];

export const TaskTable = ({
  query,
  projects,
  areas,
  empty,
}: {
  /** Which tasks to list. */
  query: ListTasks;
  projects: Project[];
  areas: Area[];
  empty: string;
}) => (
  <ItemTable
    name="tasks"
    queryKey={['tasks', query]}
    list={(options) => listTasks({ ...query, ...options })}
    columns={columns}
    lead="Done"
    empty={empty}
  >
    {(task) => (
      <ItemRow
        key={task.id}
        name={task.title}
        description={task.description}
        repeats={
          task.recurrence
            ? describeSchedule(task.recurrence.schedule)
            : undefined
        }
        address={`/tasks/${task.id}`}
        lead={<DoneButton task={task} />}
        cells={[
          <TitleCell key="title" task={task} />,
          <ActionCell key="action" task={task} quiet={query.view} />,
          <StatusCell key="status" task={task} quiet="not_started" />,
          <DueDateCell key="due-date" task={task} />,
          <PriorityCell key="priority" task={task} />,
          <ProjectCell key="project" task={task} projects={projects} />,
          <AreaCell key="area" task={task} areas={areas} />,
        ]}
        archiveButton={<ArchiveTaskButton task={task} isIcon />}
      />
    )}
  </ItemTable>
);
