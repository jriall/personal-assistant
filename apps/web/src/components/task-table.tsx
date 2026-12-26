import type { Area, Project, Task } from '@personal-assistant/api-client';
import { ItemRow, ItemTable } from '@/components/item-table';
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

const columns = [
  'Title',
  'Status',
  'Priority',
  'Due date',
  'Project',
  'Area',
  'Action',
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
  <ItemTable items={tasks} columns={columns} empty={empty}>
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
