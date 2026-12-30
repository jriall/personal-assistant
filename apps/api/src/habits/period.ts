import type { HabitPeriod } from '../generated/prisma/enums.js';

// Dates here have no time and look like 2027-01-31, so they compare as text.
// Everything works in UTC, so that results never depend on a time zone.

const DAY = 24 * 60 * 60 * 1000;

/** The first and last day of a day, week or month. */
export interface Span {
  startsOn: string;
  endsOn: string;
}

const toText = (time: number) => new Date(time).toISOString().slice(0, 10);

export const addDays = (date: string, days: number) =>
  toText(new Date(date).getTime() + days * DAY);

/** How many days there are, including both the first and the last. */
export const countDays = (from: string, to: string) =>
  Math.round((new Date(to).getTime() - new Date(from).getTime()) / DAY) + 1;

/** The day, week from Monday, or month that a date is in. */
export function periodOf(period: HabitPeriod, date: string): Span {
  if (period === 'day') return { startsOn: date, endsOn: date };
  const day = new Date(date);
  if (period === 'week') {
    const startsOn = addDays(date, -((day.getUTCDay() + 6) % 7));
    return { startsOn, endsOn: addDays(startsOn, 6) };
  }
  // Day 0 is the last of the month before.
  const end = Date.UTC(day.getUTCFullYear(), day.getUTCMonth() + 1, 0);
  return { startsOn: `${date.slice(0, 8)}01`, endsOn: toText(end) };
}
