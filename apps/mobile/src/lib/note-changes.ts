import type { CreateNote, UpdateNote } from '@personal-assistant/api-client';
import { createNote, updateNote } from './api';
import type { ItemChange } from './item-changes';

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
