import type { Note, UpdateNote } from '@personal-assistant/api-client';
import { useArchiveOrRestore, useChange } from '@/hooks/use-change';
import { archiveNote, createNote, restoreNote, updateNote } from '@/lib/api';

export const useCreateNote = () =>
  useChange({ verb: 'create', item: 'note' }, ['notes'], createNote);

/** `property` names what is being changed, for the toast. */
export const useUpdateNote = (note: Note, property: string) =>
  useChange(
    { verb: 'update', item: 'note', property },
    ['notes'],
    (body: UpdateNote) => updateNote(note.id, body),
  );

export const useArchiveOrRestoreNote = (note: Note) =>
  useArchiveOrRestore('note', note, ['notes'], {
    archive: archiveNote,
    restore: restoreNote,
  });
