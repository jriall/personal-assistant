import type { Birthday, Task } from '@personal-assistant/api-client';
import { addDays, format } from 'date-fns';
import type { EventRow } from './calendar';
import { fromDate, toDate, today } from './dates';

/** "Good morning, James". Leaves out the name when it is not known. */
export function greeting(name: string | null | undefined, now = new Date()) {
  const hour = now.getHours();
  const part = hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';
  const firstName = name?.trim().split(/\s+/)[0];
  return `Good ${part}${firstName ? `, ${firstName}` : ''}`;
}

/** "Wednesday 30 December" */
export const formatToday = (date: string) =>
  format(toDate(date), 'EEEE d MMMM');

/**
 * Divides the tasks that are due soon into those to do today, which includes
 * late ones, and those coming up. The API does not, so that a saved copy is
 * still right the next day.
 */
export function divideDue(tasks: Task[], currentDate = today()) {
  const isDue = ({ dueDate }: Task) =>
    dueDate !== null && dueDate <= currentDate;
  return {
    due: tasks.filter(isDue),
    upcoming: tasks.filter((task) => !isDue(task)),
  };
}

const words = [
  'no',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
];

/** "three", or "12" */
const inWords = (count: number) => words[count] ?? String(count);

const capitalise = (text: string) =>
  `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

const things = (count: number) =>
  `${inWords(count)} ${count === 1 ? 'thing' : 'things'}`;

const isOrAre = (count: number) => (count === 1 ? 'is' : 'are');

/**
 * "Four things are due today, and one is late.", or "That's everything for
 * today. You finished three things."
 */
export function summariseDay(
  due: Pick<Task, 'dueDate'>[],
  doneCount: number,
  currentDate = today(),
  /** From `countDailyLeft`, or null if the habits could not be loaded. */
  habitsLeft: number | null = 0,
): string {
  if (habitsLeft !== 0) {
    const tasks =
      due.length === 0 && doneCount > 0
        ? 'Your tasks for today are done.'
        : summariseDay(due, doneCount, currentDate);
    if (habitsLeft === null) return tasks;
    return `${tasks} ${capitalise(inWords(habitsLeft))} daily ${habitsLeft === 1 ? 'habit is' : 'habits are'} left.`;
  }
  if (due.length === 0 && doneCount > 0) {
    return `That’s everything for today. You finished ${things(doneCount)}.`;
  }
  const late = due.filter(
    ({ dueDate }) => dueDate !== null && dueDate < currentDate,
  ).length;
  const dueToday = due.length - late;
  if (dueToday === 0) {
    return late === 0
      ? 'Nothing is due today.'
      : `Nothing is due today, but ${things(late)} ${isOrAre(late)} late.`;
  }
  const start = `${capitalise(things(dueToday))} ${isOrAre(dueToday)} due today`;
  return late === 0
    ? `${start}.`
    : `${start}, and ${inWords(late)} ${isOrAre(late)} late.`;
}

/**
 * How many tasks the Next list has besides those already shown as due. Those
 * due in other lists, such as Waiting, are not in it.
 */
export const countMoreNext = (nextTotal: number, due: Pick<Task, 'action'>[]) =>
  Math.max(
    0,
    nextTotal -
      due.filter(({ action }) => action === 'next' || action === 'scheduled')
        .length,
  );

/** The day after a date. */
export const dayAfter = (date: string) => fromDate(addDays(toDate(date), 1));

/** How many days after today are coming up. */
const COMING_UP_DAYS = 2;

export type ComingUpEvent = Omit<EventRow, 'location'>;

/** A birthday as it is listed on one day. */
export type BirthdayRow = { id: string; text: string };

export type ComingUpDay = {
  date: string;
  /** "Tomorrow", or "Monday". */
  label: string;
  birthdays: BirthdayRow[];
  events: ComingUpEvent[];
  tasks: Task[];
};

/** "Today", "Tomorrow", "Monday", or "Wed 6 Jan" if it is a week or more away. */
export function labelDay(date: string, currentDate: string) {
  if (date === currentDate) return 'Today';
  if (date === dayAfter(currentDate)) return 'Tomorrow';
  // The day in a week has the same name as today.
  return format(
    toDate(date),
    date >= fromDate(addDays(toDate(currentDate), 7)) ? 'EEE d MMM' : 'EEEE',
  );
}

type NextBirthday = Pick<Birthday, 'id' | 'name' | 'nextDate' | 'nextAge'>;

const toBirthdayRow = ({ id, name, nextAge }: NextBirthday): BirthdayRow => ({
  id,
  // Someone born today is not turning 0.
  text: nextAge ? `${name} turns ${nextAge}` : `${name}’s birthday`,
});

export const listBirthdaysToday = (
  birthdays: NextBirthday[],
  currentDate = today(),
) =>
  birthdays
    .filter(({ nextDate }) => nextDate === currentDate)
    .map(toBirthdayRow);

/** Tomorrow and the day after, if they have something in them. */
export function listComingUp(
  /** From `divideDue`, the soonest first. */
  upcoming: Task[],
  birthdays: NextBirthday[],
  currentDate = today(),
  /** From `listEventsComingUp`. */
  events: (ComingUpEvent & { date: string })[] = [],
): ComingUpDay[] {
  const last = fromDate(addDays(toDate(currentDate), COMING_UP_DAYS));
  const days = new Map<string, ComingUpDay>();
  const day = (date: string) => {
    const found = days.get(date) ?? {
      date,
      label: labelDay(date, currentDate),
      birthdays: [],
      events: [],
      tasks: [],
    };
    days.set(date, found);
    return found;
  };
  for (const birthday of birthdays) {
    const { nextDate } = birthday;
    // An old copy can have dates that have passed.
    if (nextDate <= currentDate || nextDate > last) continue;
    day(nextDate).birthdays.push(toBirthdayRow(birthday));
  }
  for (const { date, ...event } of events) {
    if (date <= last) day(date).events.push(event);
  }
  for (const task of upcoming) {
    if (task.dueDate && task.dueDate <= last)
      day(task.dueDate).tasks.push(task);
  }
  return [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
}
