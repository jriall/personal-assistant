import type { Task } from '@personal-assistant/api-client';
import { format } from 'date-fns';
import { toDate, today } from './dates';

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

/** "Four things are due today, and one is late." */
export function summariseDue(
  due: Pick<Task, 'dueDate'>[],
  currentDate = today(),
) {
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
