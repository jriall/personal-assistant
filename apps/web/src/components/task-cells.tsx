'use client';

import type { Area, Project, Task } from '@personal-assistant/api-client';
import {
  actionColors,
  actionLabels,
  available,
  DUE_DATE_NEEDED,
  EMPTY,
  nameOf,
  needsDueDate,
  NONE,
  type Option,
  pastShortcuts,
  priorityColors,
  priorityLabels,
  statusColors,
  statusLabels,
  taskDue,
  toOptions,
} from '@personal-assistant/shared';
import { useRef, useState } from 'react';
import { ArchiveButton } from '@/components/archive-button';
import { ArchiveChoice } from '@/components/archive-choice';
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

/** For lists, where only what is unusual has a colour. */
type Quiet = {
  /** The value to show as plain text. */
  quiet?: string;
};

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

export function DueDateCell({ task, isFull }: Props & { isFull?: boolean }) {
  const save = useUpdateTask(task, 'due date');
  const dueDate = currentValue(save, task, 'dueDate');
  return (
    <DateCell
      label={`Due date of ${task.title}`}
      value={dueDate}
      due={taskDue({ ...task, dueDate })}
      isFull={isFull}
      onSave={(dueDate) => save.mutate({ dueDate })}
    />
  );
}

/** The day that a recurring task was really done, which may be before today. */
export function FinishedOnCell({ task }: Props) {
  const save = useUpdateTask(task, 'finish date');
  return (
    <DateCell
      label={`Finish date of ${task.title}`}
      value={currentValue(save, task, 'finishedOn')}
      shortcuts={pastShortcuts}
      isRequired
      onSave={(finishedOn) => finishedOn && save.mutate({ finishedOn })}
    />
  );
}

/** Scheduling a task that has no due date asks for one, and saves both. */
export function ActionCell({ task, quiet }: Props & Quiet) {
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
        quiet={quiet}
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

export const StatusCell = ({ task, quiet }: Props & Quiet) => (
  <ChoiceCell
    task={task}
    field="status"
    name="status"
    options={toOptions(statusLabels, statusColors)}
    quiet={quiet}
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
    <span
      title="Set by the project"
      data-empty={task.areaId ? undefined : ''}
      className="block truncate data-empty:text-muted-foreground"
    >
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

/** Archiving the open task of a recurring one asks whether that stops too. */
export function ArchiveTaskButton({
  task,
  isIcon,
}: Props & { isIcon?: boolean }) {
  const [isAsking, setIsAsking] = useState(false);
  const change = useArchiveOrRestoreTask(task);
  const { recurrence, completedAt } = task;
  const asks = recurrence !== null && completedAt === null;
  return (
    <>
      <ArchiveButton
        name={task.title}
        isArchived={task.archivedAt !== null}
        change={
          asks
            ? {
                isPending: change.isPending,
                mutate: () => setIsAsking(true),
              }
            : change
        }
        isIcon={isIcon}
      />
      {asks && (
        <ArchiveChoice
          task={task}
          recurringTaskId={recurrence.recurringTaskId}
          skip={change}
          open={isAsking}
          onOpenChange={setIsAsking}
        />
      )}
    </>
  );
}

type ChoiceField = 'status' | 'priority' | 'projectId' | 'areaId';

function ChoiceCell<Field extends ChoiceField>({
  task,
  field,
  name,
  options,
  quiet,
}: Quiet & {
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
      quiet={quiet}
      onSave={(value) => save.mutate({ [field]: value })}
    />
  );
}
