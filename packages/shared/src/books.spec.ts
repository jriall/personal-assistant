import type { Area } from '@personal-assistant/api-client';
import { expect, it } from 'vitest';
import {
  bookAreaOptions,
  findBookView,
  ratingOptions,
  statusForNewBook,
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
    label: '★★★★☆',
    spokenLabel: '4 stars',
  });
  expect(ratingOptions.at(-1)?.spokenLabel).toBe('1 star');
});

it('offers an archived area only to a book that is already in it', () => {
  const time = '2026-07-01T09:00:00.000Z';
  const area = { createdAt: time, updatedAt: time };
  const areas: Area[] = [
    { ...area, id: '1', name: 'Old', archivedAt: time },
    { ...area, id: '2', name: 'Home', archivedAt: null },
  ];
  const home = { value: '2', label: 'Home' };
  expect(bookAreaOptions(areas)).toEqual([home]);
  expect(bookAreaOptions(areas, ['1'])).toEqual([
    { value: '1', label: 'Old' },
    home,
  ]);
});
