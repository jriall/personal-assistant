import type { Habit } from '../habits/habit.dto.js';

/** What the reminder needs to know about a habit. Never its name. */
export type RemindableHabit = Pick<
  Habit,
  'archivedAt' | 'pausedOn' | 'unit'
> & {
  progress: Pick<Habit['progress'], 'todayAmount'> & {
    current: Pick<Habit['progress']['current'], 'period' | 'state'>;
  };
};

/**
 * Whether there is still something to do for the day, week or month. Every
 * evening until the target is met, because the owner prefers a daily nag to
 * hearing about a weekly habit when it is nearly too late.
 */
const isLeft = ({
  archivedAt,
  pausedOn,
  unit,
  progress: { current, todayAmount },
}: RemindableHabit) => {
  if (archivedAt || pausedOn || current.state === 'met') return false;
  // Without an amount, a weekly or monthly habit is done at most once a day.
  const isDoneForToday =
    unit === null && current.period !== 'day' && todayAmount > 0;
  return !isDoneForToday;
};

/** Null when nothing is left to do. */
export function describeHabitsLeft(
  habits: RemindableHabit[],
): { title: string; count: number } | null {
  const count = habits.filter(isLeft).length;
  if (count === 0) return null;
  return {
    title: `${count} ${count === 1 ? 'habit' : 'habits'} still to do`,
    count,
  };
}
