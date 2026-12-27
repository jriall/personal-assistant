import type { Note, UpdateNote } from '@personal-assistant/api-client';
import { useChange } from '@/hooks/use-change';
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

/** Archives an active note, or restores an archived one. */
export function useArchiveOrRestoreNote(note: Note) {
  const isActive = note.archivedAt === null;
  return useChange(
    { verb: isActive ? 'archive' : 'restore', item: 'note' },
    ['notes'],
    () => (isActive ? archiveNote : restoreNote)(note.id),
  );
}
