import type { Book, BookView } from '@personal-assistant/api-client';
import type { Option, PillColor } from './options';

export const AUTHOR_MAX = 200;

export const bookStatusLabels: Record<Book['status'], string> = {
  want_to_read: 'Want to read',
  reading: 'Reading',
  read: 'Read',
};

export const bookStatusColors: Record<Book['status'], PillColor> = {
  want_to_read: 'stone',
  reading: 'blue',
  read: 'green',
};

/** The best rating comes first. */
export const ratingOptions: Option<number>[] = [5, 4, 3, 2, 1].map(
  (rating) => ({
    value: rating,
    stars: rating,
    label: '★'.repeat(rating) + '☆'.repeat(5 - rating),
    spokenLabel: rating === 1 ? '1 star' : `${rating} stars`,
  }),
);

type View = {
  view: BookView;
  label: string;
  empty: string;
};

const reading: View = {
  view: 'reading',
  label: 'Reading',
  empty: "You're not reading anything.",
};

export const bookViews: View[] = [
  reading,
  {
    view: 'want_to_read',
    label: 'Want to read',
    empty: 'No books to read yet.',
  },
  { view: 'read', label: 'Read', empty: 'No finished books yet.' },
  { view: 'archived', label: 'Archived', empty: 'Nothing is archived.' },
];

/** Falls back to Reading when there is no name, or it is unknown. */
export const findBookView = (name: string | null) =>
  bookViews.find(({ view }) => view === name) ?? reading;

/** A new book starts in the current tab, unless that tab is not a status. */
export const statusForNewBook = (view: BookView): Book['status'] =>
  view in bookStatusLabels ? (view as Book['status']) : 'want_to_read';

/** Choosing the rating that a book has removes it. */
export const toggleRating = (rating: number | null, chosen: number) =>
  chosen === rating ? null : chosen;

/** Said beside the stars for choosing a rating. */
export const describeRating = (rating: number | null) =>
  ratingOptions.find(({ value }) => value === rating)?.spokenLabel ??
  'Rate this book';

/** How a tab shows its books: in rows, or as a grid of covers. */
export type BookLayout = 'list' | 'covers';

/** Falls back to how the tab starts when nothing, or nothing known, is chosen. */
export const findBookLayout = (
  view: BookView,
  chosen: string | null,
): BookLayout => {
  if (chosen === 'list' || chosen === 'covers') return chosen;
  return view === 'read' ? 'covers' : 'list';
};

/** How many of the newest books to read are shown below those being read. */
export const UP_NEXT_MAX = 6;

/** What is written on a book without a cover, which has no room for a subtitle. */
export const coverTitle = (title: string) =>
  title.split(':', 1)[0]?.trim() || title;

/**
 * Groups books by the year that they were finished in, in the order that they
 * come. Those without a date are last.
 */
export function groupByYear<Item extends Pick<Book, 'finishDate'>>(
  books: Item[],
) {
  const years = new Map<string, Item[]>();
  for (const book of books) {
    const year = book.finishDate?.slice(0, 4) ?? NO_DATE;
    years.set(year, [...(years.get(year) ?? []), book]);
  }
  const groups = [...years].map(([label, items]) => ({ label, items }));
  return [
    ...groups.filter(({ label }) => label !== NO_DATE),
    ...groups.filter(({ label }) => label === NO_DATE),
  ];
}
const NO_DATE = 'No date';
