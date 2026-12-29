import { ValidationException } from '../errors/validation.js';

/** The year is null when it is not known. */
export interface BirthDate {
  day: number;
  month: number;
  year: number | null;
}

const pad = (value: number, length: number) =>
  String(value).padStart(length, '0');

const toDate = (year: number, month: number, day: number) =>
  `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`;

/** Day 0 of the next month is the last day of this one. */
const daysIn = (year: number, month: number) =>
  new Date(Date.UTC(year, month, 0)).getUTCDate();

/** Rejects a date that does not exist, or has not happened yet. */
export function checkBirthDate(
  { day, month, year }: BirthDate,
  /** As YYYY-MM-DD. */
  today: string,
): void {
  // Without a year, 29 February is allowed, so use a leap year.
  if (day > daysIn(year ?? 2000, month)) {
    throw new ValidationException([
      { field: 'day', messages: ['This date does not exist'] },
    ]);
  }
  if (year !== null && toDate(year, month, day) > today) {
    throw new ValidationException([
      { field: 'year', messages: ['This date is in the future'] },
    ]);
  }
}

/**
 * When the birthday is next, which can be today, and the age it brings. In
 * years without 29 February, it is on the 28th.
 */
export function findNext(
  { day, month, year }: BirthDate,
  /** As YYYY-MM-DD. */
  today: string,
): { nextDate: string; nextAge: number | null } {
  const inYear = (candidate: number) =>
    toDate(candidate, month, Math.min(day, daysIn(candidate, month)));
  const thisYear = Number(today.slice(0, 4));
  const nextYear = inYear(thisYear) < today ? thisYear + 1 : thisYear;
  return {
    nextDate: inYear(nextYear),
    nextAge: year === null ? null : nextYear - year,
  };
}
