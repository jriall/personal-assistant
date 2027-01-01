import type { Book } from '@personal-assistant/api-client';
import type { BookFieldValues } from '@/components/book-fields';
import { useFieldChanges } from '@/hooks/use-field-changes';
import { updateWithUndo } from '@/lib/book-changes';

/** Changes a book from a list. What was chosen is shown while it is saved. */
export function useBookChanges(saved: Book) {
  const { pending, change } = useFieldChanges<BookFieldValues>(
    (changes, property, earlier) =>
      updateWithUndo({ ...saved, ...earlier }, changes, property),
  );
  return { book: { ...saved, ...pending }, change };
}
