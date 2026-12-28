import type {
  Book,
  CreateBook,
  UpdateBook,
} from '@personal-assistant/api-client';
import type { BookFieldValues } from '@/components/book-fields';
import { createBook, updateBook } from './api';
import { valuesBefore, type ItemChange } from './item-changes';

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

/** Changes a book from a list, where a tap in the wrong place is easy. */
export const updateWithUndo = (
  book: Book,
  changes: Partial<BookFieldValues>,
  property: string,
): ItemChange => ({
  ...update(book.id, changes, property),
  undo: update(
    book.id,
    {
      ...valuesBefore<BookFieldValues>(book, changes),
      // The API fills in or removes these when the status changes.
      ...(changes.status && {
        startDate: book.startDate,
        finishDate: book.finishDate,
      }),
    },
    property,
  ),
});
