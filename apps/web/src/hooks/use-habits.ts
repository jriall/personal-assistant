import type { HabitDaysRange } from '@personal-assistant/api-client';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useToday } from '@/hooks/use-today';
import {
  getHabit,
  getHabitDays,
  getHabitResults,
  listHabitDays,
  listHabits,
} from '@/lib/api';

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

export const useHabit = (id: string) =>
  useQuery({
    queryKey: ['habits', 'one', id, useToday()],
    queryFn: () => getHabit(id),
    placeholderData: keepPreviousData,
  });

/** The results in the chart of one habit. */
export const useHabitResults = (id: string) =>
  useQuery({
    queryKey: ['habits', 'results', id, useToday()],
    queryFn: () => getHabitResults(id),
  });

/** What was recorded on each day of one habit. */
export const useDaysOfHabit = (id: string, range: HabitDaysRange) =>
  useQuery({
    queryKey: ['habits', 'days-of', id, range, useToday()],
    queryFn: () => getHabitDays(id, range),
  });
