import type { Habit } from '@personal-assistant/api-client';
import { finishesHabitDay } from '@personal-assistant/shared';
import { useItemChange } from '@/hooks/use-item-change';
import { setDay } from '@/lib/habit-changes';
import { vibrate } from '@/lib/vibrate';

/** Sets the total of a day, and vibrates if that finishes the habit for it. */
export function useSetHabitDay(habit: Habit) {
  const { mutate, isPending, isSuccess } = useItemChange();
  return {
    isPending,
    isSuccess,
    set: (day: { date: string; amount: number; from: number }) => {
      // At once, as for a task, and not when the change has been saved.
      if (finishesHabitDay(habit, day)) vibrate();
      mutate(setDay(habit, day));
    },
  };
}
