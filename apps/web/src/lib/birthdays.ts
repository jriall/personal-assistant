import type { Birthday } from '@personal-assistant/api-client';
import { toDate, today } from '@personal-assistant/shared';
import { differenceInCalendarDays, format } from 'date-fns';

/** The names of the months, to choose from. */
export const monthOptions = Array.from({ length: 12 }, (_, index) => ({
  value: index + 1,
  label: format(new Date(2000, index), 'MMMM'),
}));

/** "3 Jul 1990", or "3 Jul" when the year is not known. */
export const formatBirthday = ({
  day,
  month,
  year,
}: Pick<Birthday, 'day' | 'month' | 'year'>) =>
  // 2000 had a 29 February.
  format(
    new Date(year ?? 2000, month - 1, day),
    year === null ? 'd MMM' : 'd MMM yyyy',
  );

/** "In 5 days, turning 37". Leaves out the age when it is not known. */
export function describeNext({
  nextDate,
  nextAge,
}: Pick<Birthday, 'nextDate' | 'nextAge'>) {
  const days = differenceInCalendarDays(toDate(nextDate), toDate(today()));
  // Can be yesterday if the page has been open since then.
  const when =
    days <= 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days} days`;
  // Someone born today is not turning 0.
  return nextAge ? `${when}, turning ${nextAge}` : when;
}

/** Null when nothing is typed, and undefined when it is not a whole number. */
export function parseTypedNumber(text: string): number | null | undefined {
  const typed = text.trim();
  if (!typed) return null;
  return /^\d+$/.test(typed) ? Number(typed) : undefined;
}
