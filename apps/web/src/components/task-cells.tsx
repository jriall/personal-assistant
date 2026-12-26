'use client';

import type { Area, Project, Task } from '@personal-assistant/api-client';
import { ArchiveIcon, ArchiveRestoreIcon } from 'lucide-react';
import { DateCell, SelectCell, TextCell } from '@/components/editable-cells';
import { Button } from '@/components/ui/button';
import {
  useArchiveOrRestoreTask,
  useUpdateTask,
} from '@/hooks/use-task-mutations';
import { available, EMPTY, NONE, toOptions, type Option } from '@/lib/options';
import {
  actionLabels,
  isOverdue,
  priorityLabels,
  statusLabels,
} from '@/lib/tasks';

// Each property of a task, shown and edited in place. Used by both the table
// and the task's own page, so that saving works the same in each.

type Props = { task: Task };

export function TitleCell({ task, className }: Props & { className?: string }) {
  const save = useUpdateTask(task, 'title');
  return (
    <TextCell
      label="Title"
      value={task.title}
      maxLength={500}
      className={className}
      isSaving={save.isPending}
      onSave={(title, onSuccess) => save.mutate({ title }, { onSuccess })}
    />
  );
}

export function DueDateCell({ task }: Props) {
  const save = useUpdateTask(task, 'due date');
  return (
    <DateCell
      label={`Due date of ${task.title}`}
      value={current(save, task, 'dueDate')}
      note={
        isOverdue(task) && (
          <span className="ml-2 font-medium text-destructive">Overdue</span>
        )
      }
      onSave={(dueDate) => save.mutate({ dueDate })}
    />
  );
}

export const ActionCell = ({ task }: Props) => (
  <ChoiceCell
    task={task}
    field="action"
    name="action"
    options={toOptions(actionLabels)}
  />
);

export const StatusCell = ({ task }: Props) => (
  <ChoiceCell
    task={task}
    field="status"
    name="status"
    options={toOptions(statusLabels)}
  />
);

export const PriorityCell = ({ task }: Props) => (
  <ChoiceCell
    task={task}
    field="priority"
    name="priority"
    options={[NONE, ...toOptions(priorityLabels)]}
  />
);

export const ProjectCell = ({
  task,
  projects,
}: Props & { projects: Project[] }) => (
  <ChoiceCell
    task={task}
    field="projectId"
    name="project"
    options={available(projects, task.projectId)}
  />
);

export const AreaCell = ({ task, areas }: Props & { areas: Area[] }) =>
  task.projectId ? (
    // The API gives a task in a project the project's area.
    <span title="Set by the project">
      {areas.find(({ id }) => id === task.areaId)?.name ?? EMPTY}
    </span>
  ) : (
    <ChoiceCell
      task={task}
      field="areaId"
      name="area"
      options={available(areas, task.areaId)}
    />
  );

/** One button for both, so that it keeps focus when it changes. */
export function ArchiveButton({ task, isIcon }: Props & { isIcon?: boolean }) {
  const change = useArchiveOrRestoreTask(task);
  const label = task.archivedAt === null ? 'Archive' : 'Restore';
  return (
    <Button
      variant={isIcon ? 'ghost' : 'outline'}
      size={isIcon ? 'icon' : 'default'}
      aria-label={isIcon ? `${label} ${task.title}` : undefined}
      title={isIcon ? label : undefined}
      // Disabling it would lose keyboard focus.
      aria-disabled={change.isPending}
      onClick={() => !change.isPending && change.mutate(undefined)}
    >
      {task.archivedAt === null ? <ArchiveIcon /> : <ArchiveRestoreIcon />}
      {!isIcon && label}
    </Button>
  );
}

type ChoiceField = 'action' | 'status' | 'priority' | 'projectId' | 'areaId';

function ChoiceCell<Field extends ChoiceField>({
  task,
  field,
  name,
  options,
}: {
  task: Task;
  field: Field;
  name: string;
  options: Option<Task[Field]>[];
}) {
  const save = useUpdateTask(task, name);
  return (
    <SelectCell
      label={`${name.charAt(0).toUpperCase()}${name.slice(1)} of ${task.title}`}
      value={current(save, task, field)}
      options={options}
      onSave={(value) => save.mutate({ [field]: value })}
    />
  );
}

/** The value being saved, or the saved one. A failure returns to the latter. */
function current<Field extends ChoiceField | 'dueDate'>(
  save: ReturnType<typeof useUpdateTask>,
  task: Task,
  field: Field,
): Task[Field] {
  const pending = save.isPending ? save.variables[field] : undefined;
  return pending === undefined ? task[field] : (pending as Task[Field]);
}
