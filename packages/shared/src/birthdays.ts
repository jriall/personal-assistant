import type { Birthday } from '@personal-assistant/api-client';
import { differenceInCalendarDays, format } from 'date-fns';
import { toDate, today } from './dates';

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

/**
 * "In 5 days, turning 37". Leaves out the age when it is not known. Null if the
 * date has passed, which an old copy can say, because only the API works out
 * the one after it.
 */
export function describeNext({
  nextDate,
  nextAge,
}: Pick<Birthday, 'nextDate' | 'nextAge'>): string | null {
  const days = differenceInCalendarDays(toDate(nextDate), toDate(today()));
  if (days < 0) return null;
  const when =
    days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days} days`;
  // Someone born today is not turning 0.
  return nextAge ? `${when}, turning ${nextAge}` : when;
}

/** Null when nothing is typed, and undefined when it is not a whole number. */
function parseTypedNumber(text: string): number | null | undefined {
  const typed = text.trim();
  if (!typed) return null;
  return /^\d+$/.test(typed) ? Number(typed) : undefined;
}

/** What has been typed and chosen in a form. */
export type BirthdayInput = {
  name: string;
  day: string;
  month: number | null;
  year: string;
};

export const toBirthdayInput = (
  saved?: Pick<Birthday, 'name' | 'day' | 'month' | 'year'>,
): BirthdayInput => ({
  name: saved?.name ?? '',
  day: String(saved?.day ?? ''),
  month: saved?.month ?? null,
  year: String(saved?.year ?? ''),
});

/**
 * The birthday to save, or undefined until everything needed is filled in. Only
 * the API checks that the date exists, and explains when it does not.
 */
export function readBirthdayInput(input: BirthdayInput) {
  const name = input.name.trim();
  const day = parseTypedNumber(input.day);
  const year = parseTypedNumber(input.year);
  const { month } = input;
  if (!name || !day || !month || year === undefined) return undefined;
  return { name, day, month, year };
}
