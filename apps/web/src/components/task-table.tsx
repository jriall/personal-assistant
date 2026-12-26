import type {
  Area,
  ListTasks,
  Project,
  TaskSort,
} from '@personal-assistant/api-client';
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
  { label: 'Status', sortKey: 'status' },
  { label: 'Priority', sortKey: 'priority' },
  { label: 'Due date', sortKey: 'dueDate' },
  { label: 'Project', sortKey: 'project' },
  { label: 'Area', sortKey: 'area' },
  { label: 'Action', sortKey: 'action' },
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
    list={(sort) => listTasks({ ...query, ...sort })}
    columns={columns}
    empty={empty}
  >
    {(task) => (
      <ItemRow
        key={task.id}
        name={task.title}
        address={`/tasks/${task.id}`}
        cells={[
          <TitleCell key="title" task={task} />,
          <StatusCell key="status" task={task} />,
          <PriorityCell key="priority" task={task} />,
          <DueDateCell key="due-date" task={task} />,
          <ProjectCell key="project" task={task} projects={projects} />,
          <AreaCell key="area" task={task} areas={areas} />,
          <ActionCell key="action" task={task} />,
        ]}
        archiveButton={<ArchiveTaskButton task={task} isIcon />}
      />
    )}
  </ItemTable>
);
