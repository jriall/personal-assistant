import type { HabitDaysRange } from '@personal-assistant/api-client';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useToday } from '@/hooks/use-today';
import { listHabitDays, listHabits } from '@/lib/api';

/** All habits, with their progress, which is loaded again on a new day. */
export const useHabits = (view: 'active' | 'archived') =>
  useQuery({
    queryKey: ['habits', view, useToday()],
    queryFn: () => listHabits({ view }),
    placeholderData: keepPreviousData,
  });

/** What was recorded on each day of the active habits. */
export const useHabitDays = (range: HabitDaysRange) =>
  useQuery({
    queryKey: ['habits', 'days', range, useToday()],
    queryFn: () => listHabitDays(range),
  });
