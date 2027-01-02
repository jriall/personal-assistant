import { expect, it } from 'vitest';
import { describePlants } from './planta-notifications.js';

it.each([
  [3, 2, '3 tasks due today and 2 overdue'],
  [1, 0, '1 task due today'],
  [1, 1, '1 task due today and 1 overdue'],
  [0, 2, '2 tasks overdue'],
  [0, 1, '1 task overdue'],
])('words %i due and %i overdue', (due, overdue, counts) => {
  expect(describePlants({ due, overdue })).toBe(
    `Time to look after the plants: ${counts}`,
  );
});
