import { format, isValid, parse, parseISO } from 'date-fns';

// The API's dates have no time and look like 2026-07-03. The calendar needs
// Date objects, which these read and write in the browser's own time zone.
// Going through UTC instead could move a date by a day.

export const toDate = (date: string) => parseISO(date);

export const fromDate = (date: Date) => format(date, 'yyyy-MM-dd');

const typedFormats = ['d MMM yyyy', 'd MMMM yyyy', 'd/M/yyyy', 'yyyy-MM-dd'];

/** Null when nothing is typed, and undefined when it is not a full date. */
export function parseTypedDate(text: string): string | null | undefined {
  const typed = text.trim().replace(/\s+/g, ' ');
  if (!typed) return null;
  for (const typedFormat of typedFormats) {
    const date = parse(typed, typedFormat, new Date(2000, 0));
    // Typing "2026" passes through the years 2, 20 and 202.
    if (isValid(date) && date.getFullYear() >= 2000) return fromDate(date);
  }
  return undefined;
}
