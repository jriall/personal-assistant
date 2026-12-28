'use client';

import type { Area, Project, Task } from '@personal-assistant/api-client';
import {
  actionColors,
  actionLabels,
  available,
  DUE_DATE_NEEDED,
  EMPTY,
  isOverdue,
  nameOf,
  needsDueDate,
  NONE,
  type Option,
  priorityColors,
  priorityLabels,
  statusColors,
  statusLabels,
  toOptions,
} from '@personal-assistant/shared';
import { useRef, useState } from 'react';
import { ArchiveButton } from '@/components/archive-button';
import { DatePrompt } from '@/components/date-picker';
import { DateCell, SelectCell, TextCell } from '@/components/editable-cells';
import { currentValue } from '@/hooks/use-change';
import {
  useArchiveOrRestoreTask,
  useUpdateTask,
} from '@/hooks/use-task-mutations';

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
      value={currentValue(save, task, 'dueDate')}
      isOverdue={isOverdue(task)}
      onSave={(dueDate) => save.mutate({ dueDate })}
    />
  );
}

/** Scheduling a task that has no due date asks for one, and saves both. */
export function ActionCell({ task }: Props) {
  const button = useRef<HTMLButtonElement>(null);
  const [isAsking, setIsAsking] = useState(false);
  const save = useUpdateTask(task, 'action');
  const schedule = useUpdateTask(task, 'action and due date');
  return (
    <>
      <SelectCell
        ref={button}
        label={`Action of ${task.title}`}
        value={currentValue(
          schedule.isPending ? schedule : save,
          task,
          'action',
        )}
        options={toOptions(actionLabels, actionColors)}
        onSave={(action) => {
          if (needsDueDate({ ...task, action })) setIsAsking(true);
          else save.mutate({ action });
        }}
      />
      <DatePrompt
        label={`Due date of ${task.title}`}
        reason={DUE_DATE_NEEDED}
        anchor={button}
        open={isAsking}
        onClose={() => setIsAsking(false)}
        onChoose={(dueDate) =>
          schedule.mutate({ action: 'scheduled', dueDate })
        }
      />
    </>
  );
}

export const StatusCell = ({ task }: Props) => (
  <ChoiceCell
    task={task}
    field="status"
    name="status"
    options={toOptions(statusLabels, statusColors)}
  />
);

export const PriorityCell = ({ task }: Props) => (
  <ChoiceCell
    task={task}
    field="priority"
    name="priority"
    options={[NONE, ...toOptions(priorityLabels, priorityColors)]}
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
    <span title="Set by the project" className="block truncate">
      {nameOf(areas, task.areaId) ?? EMPTY}
    </span>
  ) : (
    <ChoiceCell
      task={task}
      field="areaId"
      name="area"
      options={available(areas, task.areaId)}
    />
  );

export const ArchiveTaskButton = ({
  task,
  isIcon,
}: Props & { isIcon?: boolean }) => (
  <ArchiveButton
    name={task.title}
    isArchived={task.archivedAt !== null}
    change={useArchiveOrRestoreTask(task)}
    isIcon={isIcon}
  />
);

type ChoiceField = 'status' | 'priority' | 'projectId' | 'areaId';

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
      value={currentValue(save, task, field)}
      options={options}
      onSave={(value) => save.mutate({ [field]: value })}
    />
  );
}
