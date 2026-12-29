import { format, parseISO } from 'date-fns';

// The API's dates have no time and look like 2026-07-03. Calendars need Date
// objects, which these read and write in the device's own time zone. Going
// through UTC instead could move a date by a day.

export const toDate = (date: string) => parseISO(date);

export const fromDate = (date: Date) => format(date, 'yyyy-MM-dd');

/** Today where the device is. */
export const today = () => fromDate(new Date());

/** Makes a function that writes a date without a time in the given form. */
export const dateFormatter = (options: Intl.DateTimeFormatOptions) => {
  // A date without a time is read as midnight UTC.
  const formatter = new Intl.DateTimeFormat('en-GB', {
    ...options,
    timeZone: 'UTC',
  });
  return (date: string) => formatter.format(new Date(date));
};

/** "3 Jul 2026" */
export const formatDate = dateFormatter({
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/** "3 Jul" */
export const formatShort = dateFormatter({ day: 'numeric', month: 'short' });

/** Leaves out the year if it is the current one. */
export const formatNear = (date: string, currentDate = today()) =>
  date.slice(0, 4) === currentDate.slice(0, 4)
    ? formatShort(date)
    : formatDate(date);

const timeFormat = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

/** A moment in time, shown in the device's time zone. */
export const formatTime = (time: string) => timeFormat.format(new Date(time));

/** A date to choose with one tap, as a number of days from today. */
export type DateShortcut = { label: string; days: number };

export const upcomingShortcuts: DateShortcut[] = [
  { label: 'Today', days: 0 },
  { label: 'Tomorrow', days: 1 },
  { label: 'In a week', days: 7 },
];

/** For dates of things that have already happened. */
export const pastShortcuts: DateShortcut[] = [
  { label: 'Today', days: 0 },
  { label: 'Yesterday', days: -1 },
  { label: 'A week ago', days: -7 },
];
