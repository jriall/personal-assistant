import type {
  Book,
  BookMatch,
  CoverChoices,
} from '@personal-assistant/api-client';
import { toMatchTitle } from '@personal-assistant/shared';
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useChange } from '@/hooks/use-change';
import {
  chooseBookCover,
  findBookCover,
  findBookMatches,
  getCoverChoices,
  updateBook,
} from '@/lib/api';
import { notifyFailure } from '@/lib/notify';

// The API already tries Open Library again, and the user can do without it.
const TRY_ONCE = { retry: false, refetchOnWindowFocus: false } as const;

/** Books on Open Library with a title like this one. */
export const useBookMatches = (typed: string, enabled = true) => {
  const title = toMatchTitle(typed);
  return useQuery({
    queryKey: ['book-matches', title],
    queryFn: () => findBookMatches(title ?? ''),
    enabled: enabled && title !== null,
    staleTime: Infinity,
    placeholderData: title === null ? undefined : keepPreviousData,
    ...TRY_ONCE,
  });
};

/** What a book's cover was when its choices were loaded or last chosen from. */
type Choices = CoverChoices & { coverId: string | undefined };

const choicesKey = ({ id, title, author }: Book) => [
  'cover-choices',
  id,
  title,
  author,
];

/** The covers to choose from for a book. */
export function useCoverChoices(book: Book, enabled: boolean) {
  const coverId = book.cover?.id;
  const query = useQuery({
    queryKey: choicesKey(book),
    queryFn: async (): Promise<Choices> => ({
      ...(await getCoverChoices(book.id)),
      coverId,
    }),
    enabled,
    staleTime: Infinity,
    ...TRY_ONCE,
  });
  const { data } = query;
  return {
    query,
    /**
     * Open Library's number for the cover in use, null for a photo, or undefined
     * while neither is known, such as after adding a photo on another device.
     */
    current: data && data.coverId === coverId ? data.current : undefined,
  };
}

const COVER_CHANGE = { verb: 'update', item: 'cover' } as const;

export function useChooseCover(book: Book) {
  const queryClient = useQueryClient();
  return useChange(COVER_CHANGE, ['books'], async (chosen: number) => {
    const changed = await choose(book.id, chosen);
    queryClient.setQueryData<Choices>(
      choicesKey(book),
      (choices) =>
        choices && { ...choices, current: chosen, coverId: changed.cover?.id },
    );
  });
}

const choose = (bookId: string, openLibraryCoverId: number) =>
  chooseBookCover(bookId, { coverId: crypto.randomUUID(), openLibraryCoverId });

/** Fills in the author and cover of a book without an author. */
export const useFillIn = (book: Book) =>
  useChange(
    { verb: 'update', item: 'book', property: 'author' },
    ['books'],
    async ({ author, openLibraryCoverId }: BookMatch) => {
      // If the cover then fails, the author is kept, and the API looks for a
      // cover later.
      await updateBook(book.id, { author });
      if (openLibraryCoverId === null) return;
      await choose(book.id, openLibraryCoverId).catch((error: Error) =>
        notifyFailure(COVER_CHANGE, error),
      );
    },
  );

/**
 * Gives a new book its cover, without anything having to wait for it. Only
 * a cover that the user chose can fail visibly, because the API looks for any
 * other again within the hour.
 */
export function useAddFirstCover() {
  const queryClient = useQueryClient();
  return async (bookId: string, chosen: number | null = null) => {
    try {
      await (chosen === null ? findBookCover(bookId) : choose(bookId, chosen));
    } catch (error) {
      if (chosen !== null && error instanceof Error) {
        notifyFailure({ verb: 'add', item: 'cover' }, error);
      }
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ['books'] });
  };
}
