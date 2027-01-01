import type {
  Book,
  BookMatch,
  CoverChoices,
} from '@personal-assistant/api-client';
import { toMatchTitle } from '@personal-assistant/shared';
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import {
  chooseBookCover,
  findBookCover,
  findBookMatches,
  getCoverChoices,
  updateBook,
} from '@/lib/api';
import { showFailure } from '@/lib/toast';

/** Books on Open Library with a title like this one. */
export const useBookMatches = (typed: string, enabled = true) => {
  const title = toMatchTitle(typed);
  return useQuery({
    queryKey: ['book-matches', title],
    queryFn: () => findBookMatches(title ?? ''),
    enabled: enabled && title !== null,
    staleTime: Infinity,
    placeholderData: title === null ? undefined : keepPreviousData,
    // The API already tries Open Library again, and the user can do without it.
    retry: false,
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
    retry: false,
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

const choose = (bookId: string, openLibraryCoverId: number) =>
  chooseBookCover(bookId, { coverId: randomUUID(), openLibraryCoverId });

export function useChooseCover(book: Book) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (chosen: number) => choose(book.id, chosen),
    onSuccess: (changed, chosen) => {
      queryClient.setQueryData<Choices>(
        choicesKey(book),
        (choices) =>
          choices && {
            ...choices,
            current: chosen,
            coverId: changed.cover?.id,
          },
      );
      return queryClient.invalidateQueries({ queryKey: ['books'] });
    },
    onError: (error) => showFailure(COVER_CHANGE, error),
  });
}

/** Fills in the author and cover of a book without an author. */
export function useFillIn({ id }: Book) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ author, openLibraryCoverId }: BookMatch) => {
      // If the cover then fails, the author is kept, and the API looks for a
      // cover later.
      await updateBook(id, { author });
      if (openLibraryCoverId === null) return;
      await choose(id, openLibraryCoverId).catch((error: Error) =>
        showFailure(COVER_CHANGE, error),
      );
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['books'] }),
    onError: (error) =>
      showFailure({ verb: 'update', item: 'book', property: 'author' }, error),
  });
}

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
        showFailure({ verb: 'add', item: 'cover' }, error);
      }
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ['books'] });
  };
}
