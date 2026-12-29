import type { RepeatFrom, RepeatUnit } from '../generated/prisma/enums.js';

// Dates here have no time and look like 2027-01-31, so they compare as text.
// Today's date is always given, and everything works in UTC, so that the
// results never depend on the clock or a time zone. The rules have names, such
// as D4, in the comments where they are first applied.

export interface Schedule {
  /** Whether to follow the calendar, or count from when the last was finished. */
  repeatFrom: RepeatFrom;
  every: number;
  unit: RepeatUnit;
  /** The date that the pattern counts from. */
  startsOn: string;
}

/** The last occurrence to be finished. */
export interface Finished {
  scheduledOn: string;
  dueDate: string | null;
  finishedOn: string;
  /** Done, rather than skipped. */
  isDone: boolean;
}

/** The dates of an occurrence that is not finished. */
export interface Unfinished {
  scheduledOn: string;
  dueDate: string | null;
}

const DAY = 24 * 60 * 60 * 1000;
// Four digits, because the API's dates never have more.
const FIRST_DATE = '0001-01-01';
const LAST_DATE = '9999-12-31';

const toTime = (date: string) => new Date(date).getTime();
export const daysBetween = (from: string, to: string) =>
  Math.round((toTime(to) - toTime(from)) / DAY);

const latest = (...dates: (string | null)[]) =>
  dates.reduce<string>((max, date) => (date && date > max ? date : max), '');

function addDays(date: string, days: number): string {
  const result = new Date(toTime(date) + days * DAY);
  if (Number.isNaN(result.getTime()) || result.getUTCFullYear() > 9999) {
    return LAST_DATE;
  }
  if (result.getUTCFullYear() < 1) return FIRST_DATE;
  return result.toISOString().slice(0, 10);
}

/** Uses the last day of a month that is too short (D3). */
export function addMonths(date: string, months: number): string {
  const [year = 0, month = 0, day = 0] = date.split('-').map(Number);
  const total = year * 12 + (month - 1) + months;
  const newYear = Math.floor(total / 12);
  if (newYear > 9999) return LAST_DATE;
  if (newYear < 1) return FIRST_DATE;
  const newMonth = total - newYear * 12;
  // Day 0 is the last of the month before. Unlike Date.UTC, this does not take
  // the years up to 99 to be in the 20th century.
  const end = new Date(0);
  end.setUTCFullYear(newYear, newMonth + 1, 0);
  end.setUTCDate(Math.min(day, end.getUTCDate()));
  return end.toISOString().slice(0, 10);
}

/** The number of days or months in one interval. */
const intervalLength = ({ every, unit }: Schedule) =>
  ({ day: every, week: every * 7, month: every, year: every * 12 })[unit];

const inMonths = ({ unit }: Schedule) => unit === 'month' || unit === 'year';

/** A date moved by a number of the schedule's intervals. */
function addIntervals(schedule: Schedule, date: string, count: number): string {
  const amount = intervalLength(schedule) * count;
  return inMonths(schedule) ? addMonths(date, amount) : addDays(date, amount);
}

/**
 * The first date of the pattern that is after this one, and how many intervals
 * it is from the start. Always counts from the start, so that the 31st does not
 * become the 28th after a February (D2).
 */
function findAfter(schedule: Schedule, date: string, isEndless = false) {
  const length = intervalLength(schedule);
  const { startsOn } = schedule;
  const distance = inMonths(schedule)
    ? monthsBetween(startsOn, date)
    : daysBetween(startsOn, date);
  // Never too far, so the loop only ever takes a step or two.
  let count = Math.floor(distance / length) - 1;
  if (!isEndless) count = Math.max(count, 0);
  let found = addIntervals(schedule, startsOn, count);
  while (found <= date && found < LAST_DATE) {
    count += 1;
    found = addIntervals(schedule, startsOn, count);
  }
  return { date: found, count };
}

function monthsBetween(from: string, to: string): number {
  const [fromYear = 0, fromMonth = 0] = from.split('-').map(Number);
  const [toYear = 0, toMonth = 0] = to.split('-').map(Number);
  return (toYear - fromYear) * 12 + toMonth - fromMonth;
}

/** The first date of the pattern after both of an occurrence's dates (D4). */
const patternAfter = (schedule: Schedule, last: Finished | null) =>
  last
    ? findAfter(schedule, latest(last.scheduledOn, last.finishedOn)).date
    : schedule.startsOn;

/** The same, but not before a date. */
function patternFrom(schedule: Schedule, last: Finished | null, from: string) {
  const first = patternAfter(schedule, last);
  return first >= from ? first : findAfter(schedule, addDays(from, -1)).date;
}

/** The date of the occurrence after one that was finished (D4, D5). */
export function nextDate(schedule: Schedule, last: Finished): string {
  if (schedule.repeatFrom === 'schedule') return patternAfter(schedule, last);
  const from = last.isDone
    ? last.finishedOn
    : latest(last.scheduledOn, last.dueDate, last.finishedOn);
  return addIntervals(schedule, from, 1);
}

/** The next few dates, starting with one that the schedule gave. */
export function datesFrom(
  schedule: Schedule,
  first: string,
  count: number,
): string[] {
  // Later ones depend on when each is finished.
  if (schedule.repeatFrom === 'completion') return [first];
  const dates = [first];
  while (dates.length < count) {
    const next = findAfter(schedule, dates.at(-1) ?? first).date;
    if (next === dates.at(-1)) break;
    dates.push(next);
  }
  return dates;
}

export const isSameSchedule = (a: Schedule, b: Schedule) =>
  a.repeatFrom === b.repeatFrom &&
  a.every === b.every &&
  a.unit === b.unit &&
  a.startsOn === b.startsOn;

/** Due today counts as overdue, as it does in the apps. */
const isOverdue = ({ dueDate, scheduledOn }: Unfinished, today: string) =>
  (dueDate ?? scheduledOn) <= today;

/** The date of the current occurrence once its schedule has changed (E2). */
export function dateAfterChange(
  before: Schedule,
  after: Schedule,
  last: Finished | null,
  current: Unfinished | null,
  today: string,
): string {
  const canBePast = current !== null && isOverdue(current, today);
  if (after.repeatFrom === 'schedule') {
    return canBePast
      ? patternAfter(after, last)
      : patternFrom(after, last, today);
  }
  const usesStart =
    !last ||
    (after.startsOn !== before.startsOn && after.startsOn > last.finishedOn);
  const date = usesStart ? after.startsOn : nextDate(after, last);
  return canBePast ? date : latest(date, today);
}

/** The date to suggest when a task that was paused or stopped starts again (E5). */
export function suggestedDate(
  schedule: Schedule,
  last: Finished | null,
  current: Unfinished | null,
  today: string,
): string {
  if (schedule.repeatFrom === 'schedule') {
    return patternFrom(schedule, last, today);
  }
  const own =
    current?.dueDate ??
    current?.scheduledOn ??
    (last ? nextDate(schedule, last) : schedule.startsOn);
  return latest(own, today);
}

/** What the schedule's own date becomes when the user chooses a date (E5). */
export function scheduledOnFor(
  schedule: Schedule,
  last: Finished | null,
  chosen: string,
): string {
  if (schedule.repeatFrom === 'completion') return chosen;
  const first = patternAfter(schedule, last);
  if (first >= chosen) return first;
  const { count } = findAfter(schedule, chosen);
  return addIntervals(schedule, schedule.startsOn, count - 1);
}

const CLOSE_GAP_MIN = 14;

/**
 * Whether the current occurrence is due soon after the last one was done, such
 * as for medication that was given very late (C1).
 */
export function isCloseToLast(
  schedule: Schedule,
  last: Finished | null,
  current: Unfinished,
): boolean {
  if (schedule.repeatFrom !== 'schedule' || !last?.isDone) return false;
  const { scheduledOn, dueDate } = current;
  // Can be before the start, if the first date was changed.
  const { count } = findAfter(schedule, scheduledOn, true);
  const previous = addIntervals(schedule, schedule.startsOn, count - 2);
  const gap = daysBetween(previous, scheduledOn);
  const wait = daysBetween(last.finishedOn, dueDate ?? scheduledOn);
  return gap >= CLOSE_GAP_MIN && wait < gap / 2;
}
