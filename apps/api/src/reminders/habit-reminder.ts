import type { Habit } from '../habits/habit.dto.js';

/** What the reminder needs to know about a habit. Never its name. */
export type RemindableHabit = Pick<
  Habit,
  'archivedAt' | 'pausedOn' | 'unit'
> & {
  progress: Pick<Habit['progress'], 'daysLeft' | 'isNeededToday'> & {
    current: Pick<Habit['progress']['current'], 'period' | 'state'>;
  };
};

/**
 * Whether today can still decide if the target is met. `isNeededToday` is never
 * true for an amount in a week or month, such as 20 km, so those count on the
 * last day.
 */
const isLeftToday = ({
  archivedAt,
  pausedOn,
  unit,
  progress: { current, daysLeft, isNeededToday },
}: RemindableHabit) =>
  !archivedAt &&
  !pausedOn &&
  current.state !== 'met' &&
  (current.period === 'day' ||
    isNeededToday ||
    (unit !== null && daysLeft === 1));

/** Null when nothing is left to do. */
export function describeHabitsLeft(
  habits: RemindableHabit[],
): { title: string; count: number } | null {
  const count = habits.filter(isLeftToday).length;
  if (count === 0) return null;
  return {
    title: `${count} ${count === 1 ? 'habit' : 'habits'} left today`,
    count,
  };
}
