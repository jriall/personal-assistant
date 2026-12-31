import { expect, it } from 'vitest';
import { findBookView, ratingOptions, statusForNewBook } from './books';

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
    label: '★★★★☆',
    spokenLabel: '4 stars',
  });
  expect(ratingOptions.at(-1)?.spokenLabel).toBe('1 star');
});
