import { expect, it } from 'vitest';
import { dragCover, stepCover } from './covers';

it.each([
  [50, 1, 55],
  [50, -1, 45],
  [98, 1, 100],
  [3, -1, 0],
])('moves from %i by %i steps to %i', (position, steps, expected) => {
  expect(stepCover(position, steps)).toBe(expected);
});

// Shown 800 high in a space of 300, so 500 is hidden.
const cover = { width: 2400, height: 1600 };
const space = { width: 1200, height: 300 };

it.each([
  ['up', -50, 60],
  ['down', 50, 40],
  ['by less than one percent', 1, 49.8],
  ['past the top', 400, 0],
  ['past the bottom', -400, 100],
])('follows a drag %s', (_, distance, expected) => {
  expect(dragCover(50, distance, cover, space)).toBe(expected);
});

it('does not move a cover that is too wide to be cut off', () => {
  const wide = { width: 2400, height: 300 };
  expect(dragCover(50, 100, wide, space)).toBe(50);
});
