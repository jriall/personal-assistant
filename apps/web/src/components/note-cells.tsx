'use client';

import type { Area, Note, Project } from '@personal-assistant/api-client';
import {
  available,
  EMPTY,
  nameOf,
  type Option,
} from '@personal-assistant/shared';
import { ArchiveButton } from '@/components/archive-button';
import { SelectCell, TextCell } from '@/components/editable-cells';
import { currentValue } from '@/hooks/use-change';
import {
  useArchiveOrRestoreNote,
  useUpdateNote,
} from '@/hooks/use-note-mutations';

// Each property of a note, shown and edited in place. Used by both the table
// and the note's own page, so that saving works the same in each.

type Props = { note: Note };

export function NoteTitleCell({
  note,
  className,
}: Props & { className?: string }) {
  const save = useUpdateNote(note, 'title');
  return (
    <TextCell
      label="Title"
      value={note.title}
      maxLength={500}
      className={className}
      isSaving={save.isPending}
      onSave={(title, onSuccess) => save.mutate({ title }, { onSuccess })}
    />
  );
}

export const NoteProjectCell = ({
  note,
  projects,
}: Props & { projects: Project[] }) => (
  <PlaceCell
    note={note}
    field="projectId"
    name="project"
    options={available(projects, note.projectId)}
  />
);

export const NoteAreaCell = ({ note, areas }: Props & { areas: Area[] }) =>
  note.projectId ? (
    // The API gives a note in a project the project's area.
    <span
      title="Set by the project"
      data-empty={note.areaId ? undefined : ''}
      className="block truncate data-empty:text-muted-foreground"
    >
      {nameOf(areas, note.areaId) ?? EMPTY}
    </span>
  ) : (
    <PlaceCell
      note={note}
      field="areaId"
      name="area"
      options={available(areas, note.areaId)}
    />
  );

export const ArchiveNoteButton = ({
  note,
  isIcon,
}: Props & { isIcon?: boolean }) => (
  <ArchiveButton
    name={note.title}
    isArchived={note.archivedAt !== null}
    change={useArchiveOrRestoreNote(note)}
    isIcon={isIcon}
  />
);

function PlaceCell({
  note,
  field,
  name,
  options,
}: Props & {
  field: 'projectId' | 'areaId';
  name: 'project' | 'area';
  options: Option<string | null>[];
}) {
  const save = useUpdateNote(note, name);
  return (
    <SelectCell
      label={`${name === 'project' ? 'Project' : 'Area'} of ${note.title}`}
      value={currentValue(save, note, field)}
      options={options}
      onSave={(value) => save.mutate({ [field]: value })}
    />
  );
}
