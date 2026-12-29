'use client';

import type { Area, Project } from '@personal-assistant/api-client';
import {
  available,
  projectDue,
  projectStatusOptions,
} from '@personal-assistant/shared';
import { ArchiveButton } from '@/components/archive-button';
import { DateCell, SelectCell, TextCell } from '@/components/editable-cells';
import { currentValue } from '@/hooks/use-change';
import {
  useArchiveOrRestoreProject,
  useUpdateProject,
} from '@/hooks/use-project-mutations';

type Props = { project: Project };

export function ProjectNameCell({
  project,
  className,
}: Props & { className?: string }) {
  const save = useUpdateProject(project, 'name');
  return (
    <TextCell
      label="Name"
      value={project.name}
      maxLength={200}
      className={className}
      isSaving={save.isPending}
      onSave={(name, onSuccess) => save.mutate({ name }, { onSuccess })}
    />
  );
}

export function ProjectStatusCell({
  project,
  quiet,
}: Props & {
  /** The value to show as plain text, in a list. */
  quiet?: string;
}) {
  const save = useUpdateProject(project, 'status');
  return (
    <SelectCell
      label={`Status of ${project.name}`}
      value={currentValue(save, project, 'status')}
      options={projectStatusOptions}
      quiet={quiet}
      onSave={(status) => save.mutate({ status })}
    />
  );
}

export function ProjectDueDateCell({
  project,
  isFull,
}: Props & { isFull?: boolean }) {
  const save = useUpdateProject(project, 'due date');
  const dueDate = currentValue(save, project, 'dueDate');
  return (
    <DateCell
      label={`Due date of ${project.name}`}
      value={dueDate}
      due={projectDue({ ...project, dueDate })}
      isFull={isFull}
      onSave={(dueDate) => save.mutate({ dueDate })}
    />
  );
}

export function ProjectAreaCell({ project, areas }: Props & { areas: Area[] }) {
  const save = useUpdateProject(project, 'area');
  return (
    <SelectCell
      label={`Area of ${project.name}`}
      value={currentValue(save, project, 'areaId')}
      options={available(areas, project.areaId)}
      onSave={(areaId) => save.mutate({ areaId })}
    />
  );
}

export const ArchiveProjectButton = ({
  project,
  isIcon,
}: Props & { isIcon?: boolean }) => (
  <ArchiveButton
    name={project.name}
    isArchived={project.archivedAt !== null}
    change={useArchiveOrRestoreProject(project)}
    isIcon={isIcon}
  />
);
