import type { Habit, UpdateHabit } from '@personal-assistant/api-client';
import { describeMet } from '@personal-assistant/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from '@/components/ui/toast';
import {
  changeOptions,
  runChange,
  useArchiveOrRestore,
  useChange,
} from '@/hooks/use-change';
import {
  archiveHabit,
  createHabit,
  pauseHabit,
  restoreHabit,
  resumeHabit,
  setHabitDay,
  updateHabit,
} from '@/lib/api';
import { LONG_TIMEOUT, notifyFailure } from '@/lib/notify';

export const useCreateHabit = () =>
  useChange({ verb: 'create', item: 'habit' }, ['habits'], createHabit);

/**
 * Sets the total of a day. It only says so when that meets the target, because
 * the day itself shows everything else, and habits are pressed often.
 */
export function useSetHabitDay(habit: Habit) {
  const queryClient = useQueryClient();
  const change = { verb: 'update', item: 'habit' } as const;
  const wasMet = habit.progress.current.state === 'met';
  return useMutation({
    mutationFn: ({ date, amount }: HabitDayChange) =>
      setHabitDay(habit.id, date, amount),
    onSuccess: (saved, { date, from }) => {
      if (!wasMet && saved.progress.current.state === 'met') {
        const undo = () =>
          runChange(
            queryClient,
            changeOptions(queryClient, change, ['habits'], () =>
              setHabitDay(habit.id, date, from),
            ),
          );
        toast.add({
          type: 'success',
          title: describeMet(saved),
          data: { undo },
          timeout: LONG_TIMEOUT,
        });
      }
      // Stays pending until everything that depends on the day is up to date.
      return queryClient.invalidateQueries({ queryKey: ['habits'] });
    },
    onError: (error) => notifyFailure(change, error),
  });
}

/** The new total of a day, and the one that Undo returns to. */
type HabitDayChange = { date: string; amount: number; from: number };

export const useUpdateHabit = ({ id }: Habit) =>
  useChange(
    { verb: 'update', item: 'habit' },
    ['habits'],
    (body: UpdateHabit) => updateHabit(id, body),
  );

/** Undo restores exactly what there was, because the API joins the pauses. */
export const usePauseHabit = ({ id }: Habit) =>
  useChange(
    { verb: 'pause', item: 'habit' },
    ['habits'],
    () => pauseHabit(id),
    {
      undo: () => ({
        change: { verb: 'resume', item: 'habit' },
        run: () => resumeHabit(id),
      }),
    },
  );

export const useResumeHabit = ({ id }: Habit) =>
  useChange(
    { verb: 'resume', item: 'habit' },
    ['habits'],
    () => resumeHabit(id),
    {
      undo: () => ({
        change: { verb: 'pause', item: 'habit' },
        run: () => pauseHabit(id),
      }),
    },
  );

export const useArchiveOrRestoreHabit = (habit: Habit) =>
  useArchiveOrRestore('habit', habit, ['habits'], {
    archive: archiveHabit,
    restore: restoreHabit,
  });
