import { fromDate } from '@personal-assistant/shared';
import { isValid, parse } from 'date-fns';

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
