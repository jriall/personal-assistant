import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  describeNext,
  formatBirthday,
  monthOptions,
  parseTypedNumber,
} from './birthdays';

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 6, 2, 23, 30) });
});
afterEach(() => {
  vi.useRealTimers();
});

it('shows the year only when it is known', () => {
  expect(formatBirthday({ day: 3, month: 7, year: 1990 })).toBe('3 Jul 1990');
  expect(formatBirthday({ day: 29, month: 2, year: null })).toBe('29 Feb');
});

it.each([
  ['2026-07-02', 36, 'Today, turning 36'],
  ['2026-07-03', 36, 'Tomorrow, turning 36'],
  ['2026-07-07', null, 'In 5 days'],
  ['2027-07-01', 1, 'In 364 days, turning 1'],
  ['2026-07-02', 0, 'Today'],
  ['2026-07-01', null, 'Today'],
])('describes a birthday on %s at the age of %s', (nextDate, nextAge, text) => {
  expect(describeNext({ nextDate, nextAge })).toBe(text);
});

it('names every month', () => {
  expect(monthOptions).toHaveLength(12);
  expect(monthOptions[0]).toEqual({ value: 1, label: 'January' });
});

it.each([
  ['', null],
  [' ', null],
  [' 12 ', 12],
  ['1.5', undefined],
  ['-1', undefined],
  ['1e3', undefined],
])('reads "%s" as %s', (text, number) => {
  expect(parseTypedNumber(text)).toBe(number);
});
