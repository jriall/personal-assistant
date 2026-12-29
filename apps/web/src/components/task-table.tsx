import type {
  Area,
  ListTasks,
  Project,
  TaskSort,
} from '@personal-assistant/api-client';
import { describeSchedule } from '@personal-assistant/shared';
import { FolderIcon, LayersIcon } from 'lucide-react';
import { DoneButton } from '@/components/done-button';
import {
  ItemRow,
  ItemTable,
  shownWithin,
  type Column,
} from '@/components/item-table';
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
  { label: 'Due date', sortKey: 'dueDate', width: 'w-34', isFirstOnCard: true },
  {
    label: 'Priority',
    sortKey: 'priority',
    width: 'w-26',
    isFirstOnCard: true,
  },
  { label: 'Project', sortKey: 'project', width: 'w-44', cardIcon: FolderIcon },
  { label: 'Area', sortKey: 'area', width: 'w-38', cardIcon: LayersIcon },
];

export const TaskTable = ({
  query,
  projects,
  areas,
  within,
  empty,
}: {
  /** Which tasks to list. */
  query: ListTasks;
  projects: Project[];
  areas: Area[];
  /** What its page is about, which the list does not repeat. */
  within?: 'project' | 'area';
  empty: string;
}) => (
  <ItemTable
    name="tasks"
    queryKey={['tasks', query]}
    list={(options) => listTasks({ ...query, ...options })}
    columns={shownWithin(within, columns)}
    isPlainWhenEmpty={within !== undefined}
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
          within !== 'project' && (
            <ProjectCell key="project" task={task} projects={projects} />
          ),
          !within && <AreaCell key="area" task={task} areas={areas} />,
        ].filter(Boolean)}
        archiveButton={<ArchiveTaskButton task={task} isIcon />}
      />
    )}
  </ItemTable>
);
