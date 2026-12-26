import type { Area, Project, Task } from '@personal-assistant/api-client';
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
import { nameOf } from '@/lib/options';
import { actionLabels, priorityLabels, statusLabels } from '@/lib/tasks';

/** Sorts by the order the choices are listed in, not alphabetically. */
const position = (labels: object, value: string | null) =>
  value === null ? null : Object.keys(labels).indexOf(value);

const getColumns = (projects: Project[], areas: Area[]): Column<Task>[] => [
  { label: 'Title', sortBy: (task) => task.title },
  { label: 'Status', sortBy: (task) => position(statusLabels, task.status) },
  {
    label: 'Priority',
    sortBy: (task) => position(priorityLabels, task.priority),
  },
  { label: 'Due date', sortBy: (task) => task.dueDate },
  { label: 'Project', sortBy: (task) => nameOf(projects, task.projectId) },
  { label: 'Area', sortBy: (task) => nameOf(areas, task.areaId) },
  { label: 'Action', sortBy: (task) => position(actionLabels, task.action) },
];

export const TaskTable = ({
  tasks,
  projects,
  areas,
  empty,
}: {
  tasks: Task[];
  projects: Project[];
  areas: Area[];
  empty: string;
}) => (
  <ItemTable items={tasks} columns={getColumns(projects, areas)} empty={empty}>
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
