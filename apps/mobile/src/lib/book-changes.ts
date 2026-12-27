import type { CreateBook, UpdateBook } from '@personal-assistant/api-client';
import { createBook, updateBook } from './api';
import type { ItemChange } from './item-changes';

export const create = (body: CreateBook): ItemChange => ({
  change: { verb: 'create', item: 'book' },
  run: () => createBook(body),
});

/** `property` names what is being changed, for the message. */
export const update = (
  id: string,
  body: UpdateBook,
  property: string,
): ItemChange => ({
  change: { verb: 'update', item: 'book', property },
  run: () => updateBook(id, body),
});
