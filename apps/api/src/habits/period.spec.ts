import { expect, it } from 'vitest';
import type { HabitPeriod } from '../generated/prisma/enums.js';
import { addDays, countDays, periodOf } from './period.js';

it.each<[HabitPeriod, string, string, string]>([
  ['day', '2027-03-28', '2027-03-28', '2027-03-28'],
  // Monday to Sunday, also over the end of a year.
  ['week', '2027-03-22', '2027-03-22', '2027-03-28'],
  ['week', '2027-03-28', '2027-03-22', '2027-03-28'],
  ['week', '2027-01-01', '2026-12-28', '2027-01-03'],
  ['month', '2027-02-10', '2027-02-01', '2027-02-28'],
  ['month', '2028-02-29', '2028-02-01', '2028-02-29'],
  ['month', '2026-12-31', '2026-12-01', '2026-12-31'],
])('finds the %s that %s is in', (period, date, startsOn, endsOn) => {
  expect(periodOf(period, date)).toEqual({ startsOn, endsOn });
});

it('adds and counts days', () => {
  expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
  // The clocks change in London on the 28th.
  expect(addDays('2027-03-27', 2)).toBe('2027-03-29');
  expect(countDays('2027-03-27', '2027-03-29')).toBe(3);
  expect(countDays('2027-03-27', '2027-03-27')).toBe(1);
});
