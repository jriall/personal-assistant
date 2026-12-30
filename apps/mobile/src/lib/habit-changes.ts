import type { CreateHabit, Habit } from '@personal-assistant/api-client';
import { describeMet } from '@personal-assistant/shared';
import { createHabit, pauseHabit, resumeHabit, setHabitDay } from './api';
import type { ItemChange } from './item-changes';

const item = 'habit';

export const create = (body: CreateHabit): ItemChange => ({
  change: { verb: 'create', item },
  run: () => createHabit(body),
});

const setTotal = (id: string, date: string, amount: number): ItemChange => ({
  change: { verb: 'update', item },
  run: () => setHabitDay(id, date, amount),
});

/**
 * Sets the total of a day, and says so only when that meets the target. Undo
 * returns the old total, because pressing the habit again would clear the day.
 */
export const setDay = (
  habit: Habit,
  { date, amount, from }: { date: string; amount: number; from: number },
): ItemChange => ({
  ...setTotal(habit.id, date, amount),
  undo: setTotal(habit.id, date, from),
  followUp: async (saved) =>
    habit.progress.current.state !== 'met' &&
    'progress' in saved &&
    saved.progress.current.state === 'met'
      ? { text: describeMet(saved) }
      : undefined,
});

const pauseOnly = (id: string): ItemChange => ({
  change: { verb: 'pause', item },
  run: () => pauseHabit(id),
});

const resumeOnly = (id: string): ItemChange => ({
  change: { verb: 'resume', item },
  run: () => resumeHabit(id),
});

/** Undo restores exactly what there was, because the API joins the pauses. */
export const resume = (id: string): ItemChange => ({
  ...resumeOnly(id),
  undo: pauseOnly(id),
});
