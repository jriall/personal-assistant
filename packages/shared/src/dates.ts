import { format, parseISO } from 'date-fns';

// The API's dates have no time and look like 2026-07-03. Calendars need Date
// objects, which these read and write in the device's own time zone. Going
// through UTC instead could move a date by a day.

export const toDate = (date: string) => parseISO(date);

export const fromDate = (date: Date) => format(date, 'yyyy-MM-dd');

/** Today where the device is. */
export const today = () => fromDate(new Date());

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  // A date without a time is read as midnight UTC.
  timeZone: 'UTC',
});

export const formatDate = (date: string) => dateFormat.format(new Date(date));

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
