import { expect, it } from 'vitest';
import {
  coverTitle,
  describeRating,
  findBookLayout,
  findBookView,
  groupByYear,
  ratingOptions,
  statusForNewBook,
  toggleRating,
} from './books';

it('opens Reading when a view is missing or unknown', () => {
  expect(findBookView('want_to_read').label).toBe('Want to read');
  expect(findBookView('unknown').label).toBe('Reading');
  expect(findBookView(null).label).toBe('Reading');
});

it('starts a new book in the current view, if it is a status', () => {
  expect(statusForNewBook('read')).toBe('read');
  expect(statusForNewBook('archived')).toBe('want_to_read');
});

it('shows ratings as stars, with words for screen readers', () => {
  expect(ratingOptions[1]).toEqual({
    value: 4,
    stars: 4,
    label: '★★★★☆',
    spokenLabel: '4 stars',
  });
  expect(ratingOptions.at(-1)?.spokenLabel).toBe('1 star');
});

it('shows finished books as covers and the others as a list, until changed', () => {
  expect(findBookLayout('read', null)).toBe('covers');
  expect(findBookLayout('reading', null)).toBe('list');
  expect(findBookLayout('read', 'list')).toBe('list');
  expect(findBookLayout('archived', 'covers')).toBe('covers');
  expect(findBookLayout('read', 'unknown')).toBe('covers');
});

it.each([
  ['Salt Roads: A History of the Coast', 'Salt Roads'],
  ['Salt Roads', 'Salt Roads'],
  [': Salt Roads', ': Salt Roads'],
])('writes "%s" on a cover as "%s"', (title, short) => {
  expect(coverTitle(title)).toBe(short);
});

it('groups books by the year they were finished, without a date last', () => {
  const books = [null, '2026-12-31', '2026-01-01', null, '2024-05-05'].map(
    (finishDate) => ({ finishDate }),
  );
  expect(groupByYear(books)).toEqual([
    { label: '2026', items: [books[1], books[2]] },
    { label: '2024', items: [books[4]] },
    { label: 'No date', items: [books[0], books[3]] },
  ]);
  expect(groupByYear([])).toEqual([]);
});

it('removes a rating by choosing it again', () => {
  expect(toggleRating(null, 4)).toBe(4);
  expect(toggleRating(3, 4)).toBe(4);
  expect(toggleRating(4, 4)).toBeNull();
  expect(describeRating(4)).toBe('4 stars');
  expect(describeRating(null)).toBe('Rate this book');
});
