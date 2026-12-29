import type { RecurringTask, Schedule } from '@personal-assistant/api-client';
import { differenceInCalendarDays } from 'date-fns';
import { dateFormatter, formatNear, toDate, today } from './dates';
import { describeDue } from './due-dates';

/** The largest number that the API accepts in "every 3 months". */
export const REPEAT_MAX = 365;

export const unitLabels: Record<Schedule['unit'], string> = {
  day: 'days',
  week: 'weeks',
  month: 'months',
  year: 'years',
};

export const repeatFromLabels: Record<Schedule['repeatFrom'], string> = {
  schedule: 'On set dates',
  completion: 'After I finish',
};

const formatWeekday = dateFormatter({ weekday: 'long' });
const formatDayAndMonth = dateFormatter({ day: 'numeric', month: 'long' });

// Not Intl.PluralRules, because the Android app's engine does not have it.
const suffixes: Partial<Record<number, string>> = { 1: 'st', 2: 'nd', 3: 'rd' };
const ordinal = (day: number) => {
  const isTeen = day > 10 && day < 14;
  return `${day}${(!isTeen && suffixes[day % 10]) || 'th'}`;
};

/** "Every 3 months on the 27th", or "3 months after I finish" */
export function describeSchedule({
  repeatFrom,
  every,
  unit,
  startsOn,
}: Schedule) {
  if (repeatFrom === 'completion') {
    return `${every} ${every === 1 ? unit : unitLabels[unit]} after I finish`;
  }
  const often = every === 1 ? `Every ${unit}` : `Every ${every} ${unit}s`;
  switch (unit) {
    case 'week':
      return `${often} on ${formatWeekday(startsOn)}`;
    case 'month': {
      const day = Number(startsOn.slice(-2));
      // The API uses the last day of a month that is too short.
      return `${often} on the ${ordinal(day)}${day > 28 ? ', or the last day' : ''}`;
    }
    case 'year':
      return `${often} on ${formatDayAndMonth(startsOn)}`;
    default:
      return often;
  }
}

/** "today", "in 16 days" or "3 days ago" */
export function daysAway(date: string, currentDate = today()) {
  const days = differenceInCalendarDays(toDate(date), toDate(currentDate));
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days === -1) return 'yesterday';
  return days > 0 ? `in ${days} days` : `${-days} days ago`;
}

/** "27 Feb, in 16 days" */
export const describeDate = (date: string, currentDate = today()) =>
  `${formatNear(date, currentDate)}, ${daysAway(date, currentDate)}`;

/** "Next: 27 Jan, 27 Apr, 27 Jul" */
export const describeDates = (dates: string[], currentDate = today()) =>
  `Next: ${dates.map((date) => formatNear(date, currentDate)).join(', ')}`;

/**
 * Said after archiving a project or area, because that does not stop the
 * recurring tasks in it. Undefined if there are none.
 */
export function describeActiveRepeats(count: number) {
  if (count === 0) return undefined;
  return count === 1
    ? '1 recurring task still adds tasks to it.'
    : `${count} recurring tasks still add tasks to it.`;
}

type Upcoming = NonNullable<RecurringTask['upcoming']>;

/** A task moved out of Scheduled can lose its due date. */
export const upcomingDate = (
  upcoming: Pick<Upcoming, 'dueDate' | 'scheduledOn'>,
) => upcoming.dueDate ?? upcoming.scheduledOn;

/** The upcoming task is always open. */
export const upcomingDue = (
  upcoming: Pick<Upcoming, 'dueDate' | 'scheduledOn'>,
  currentDate = today(),
) => describeDue(upcomingDate(upcoming), { isOpen: true, currentDate });

/** What follows a task that has just been finished, if anything is known. */
export function describeFollowing(
  {
    upcoming,
    archivedAt,
  }: {
    upcoming: Pick<
      Upcoming,
      'dueDate' | 'scheduledOn' | 'isCloseToLast'
    > | null;
    archivedAt: string | null;
  },
  currentDate = today(),
) {
  if (!upcoming) return archivedAt ? 'That was the last one.' : undefined;
  const next = `Next: ${describeDate(upcomingDate(upcoming), currentDate)}`;
  return upcoming.isCloseToLast
    ? `${next}. That is soon after this one.`
    : next;
}
