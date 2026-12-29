import { expect, it } from 'vitest';
import { ValidationException } from '../errors/validation.js';
import { checkBirthDate, findNext } from './next-birthday.js';

const birthday = (day: number, month: number, year: number | null = null) => ({
  day,
  month,
  year,
});

it.each([
  ['later this year', birthday(3, 7, 1990), '2026-07-02', '2026-07-03', 36],
  ['today', birthday(2, 7, 1990), '2026-07-02', '2026-07-02', 36],
  ['next year', birthday(1, 7, 1990), '2026-07-02', '2027-07-01', 37],
  ['over New Year', birthday(1, 1, 1990), '2026-12-31', '2027-01-01', 37],
  ['without a year', birthday(3, 7), '2026-07-02', '2026-07-03', null],
  ['on the day of birth', birthday(2, 7, 2026), '2026-07-02', '2026-07-02', 0],
  ['29 Feb, moved', birthday(29, 2, 2000), '2027-02-28', '2027-02-28', 27],
  ['29 Feb, passed', birthday(29, 2, 2000), '2027-03-01', '2028-02-29', 28],
  ['29 Feb, leap year', birthday(29, 2, 2000), '2028-02-28', '2028-02-29', 28],
])('finds the next birthday: %s', (_, date, today, nextDate, nextAge) => {
  expect(findNext(date, today)).toEqual({ nextDate, nextAge });
});

it.each([
  ['29 February without a year', birthday(29, 2)],
  ['29 February in a leap year', birthday(29, 2, 2000)],
  ['the end of a month', birthday(31, 12, 1990)],
  ['today', birthday(2, 7, 2026)],
])('accepts %s', (_, date) => {
  expect(() => checkBirthDate(date, '2026-07-02')).not.toThrow();
});

it.each([
  ['29 February in another year', birthday(29, 2, 1990), 'day'],
  ['29 February in 1900', birthday(29, 2, 1900), 'day'],
  ['30 February', birthday(30, 2), 'day'],
  ['31 April', birthday(31, 4), 'day'],
  ['tomorrow', birthday(3, 7, 2026), 'year'],
])('refuses %s', (_, date, field) => {
  let error: unknown;
  try {
    checkBirthDate(date, '2026-07-02');
  } catch (thrown) {
    error = thrown;
  }
  expect(error).toBeInstanceOf(ValidationException);
  expect(error).toMatchObject({ fields: [{ field }] });
});
