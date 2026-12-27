import type { Area, Book, BookView } from '@personal-assistant/api-client';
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

/** Nothing can be added to an archived area, but a book already in one stays. */
export const bookAreaOptions = (
  areas: Area[],
  currentIds: string[] = [],
): Option<string>[] =>
  areas
    .filter(({ id, archivedAt }) => !archivedAt || currentIds.includes(id))
    .map(({ id, name }) => ({ value: id, label: name }));
