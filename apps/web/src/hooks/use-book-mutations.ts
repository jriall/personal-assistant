import type { Book, UpdateBook } from '@personal-assistant/api-client';
import { useArchiveOrRestore, useChange } from '@/hooks/use-change';
import { archiveBook, createBook, restoreBook, updateBook } from '@/lib/api';

export const useCreateBook = () =>
  useChange({ verb: 'create', item: 'book' }, ['books'], createBook);

/** `property` names what is being changed, for the toast. */
export function useUpdateBook(book: Book, property: string) {
  const change = { verb: 'update', item: 'book', property } as const;
  const { id, status, startDate, finishDate } = book;
  return useChange(
    change,
    ['books'],
    (body: UpdateBook) => updateBook(id, body),
    {
      undo: (body) =>
        body.status && {
          change,
          // The API fills in or removes the dates when the status changes.
          run: () => updateBook(id, { status, startDate, finishDate }),
        },
    },
  );
}

export const useArchiveOrRestoreBook = (book: Book) =>
  useArchiveOrRestore('book', book, ['books'], {
    archive: archiveBook,
    restore: restoreBook,
  });
