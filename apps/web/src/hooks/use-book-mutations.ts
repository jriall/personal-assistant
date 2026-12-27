import type { Book, UpdateBook } from '@personal-assistant/api-client';
import { useChange } from '@/hooks/use-change';
import { archiveBook, createBook, restoreBook, updateBook } from '@/lib/api';

export const useCreateBook = () =>
  useChange({ verb: 'create', item: 'book' }, ['books'], createBook);

/** `property` names what is being changed, for the toast. */
export const useUpdateBook = (book: Book, property: string) =>
  useChange(
    { verb: 'update', item: 'book', property },
    ['books'],
    (body: UpdateBook) => updateBook(book.id, body),
  );

/** Archives an active book, or restores an archived one. */
export function useArchiveOrRestoreBook(book: Book) {
  const isActive = book.archivedAt === null;
  return useChange(
    { verb: isActive ? 'archive' : 'restore', item: 'book' },
    ['books'],
    () => (isActive ? archiveBook : restoreBook)(book.id),
  );
}
