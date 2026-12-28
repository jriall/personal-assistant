import type {
  CreateNote,
  Note,
  UpdateNote,
} from '@personal-assistant/api-client';
import type { Place } from '@/components/place-fields';
import { createNote, updateNote } from './api';
import { valuesBeforeMove, type ItemChange } from './item-changes';

export const create = (body: CreateNote): ItemChange => ({
  change: { verb: 'create', item: 'note' },
  run: () => createNote(body),
});

/** `property` names what is being changed, for the message. */
export const update = (
  id: string,
  body: UpdateNote,
  property: string,
): ItemChange => ({
  change: { verb: 'update', item: 'note', property },
  run: () => updateNote(id, body),
});

/** Moves a note from a list, where a tap in the wrong place is easy. */
export const updateWithUndo = (
  note: Note,
  changes: Partial<Place>,
  property: string,
): ItemChange => ({
  ...update(note.id, changes, property),
  undo: update(note.id, valuesBeforeMove<Place>(note, changes), property),
});
