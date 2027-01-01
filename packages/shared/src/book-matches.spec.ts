import { expect, it } from 'vitest';
import { describeMatch, toMatchTitle } from './book-matches';

it('only looks for titles that the API accepts', () => {
  expect(toMatchTitle(' It ')).toBeNull();
  expect(toMatchTitle(' Salt ')).toBe('Salt');
});

it.each([
  [1987, 312, '1987 · 312 pages'],
  [null, 1, '1 page'],
  [1987, null, '1987'],
  [null, null, ''],
])('tells a match from %s with %s pages apart', (year, pageCount, text) => {
  expect(describeMatch({ year, pageCount })).toBe(text);
});
