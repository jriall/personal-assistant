'use client';

import type { Area, Project } from '@personal-assistant/api-client';
import { available } from '@personal-assistant/shared';
import { ArchiveButton } from '@/components/archive-button';
import { SelectCell, TextCell } from '@/components/editable-cells';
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

export function ProjectAreaCell({ project, areas }: Props & { areas: Area[] }) {
  const save = useUpdateProject(project, 'area');
  const pending = save.isPending ? save.variables.areaId : undefined;
  return (
    <SelectCell
      label={`Area of ${project.name}`}
      value={pending === undefined ? project.areaId : pending}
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
