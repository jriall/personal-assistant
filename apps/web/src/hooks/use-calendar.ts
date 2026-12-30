import { calendarStaleTime } from '@personal-assistant/shared';
import { useQuery } from '@tanstack/react-query';
import { getCalendar } from '@/lib/api';

/** The shared calendar, loaded apart from the rest of the homepage. */
export const useCalendar = () =>
  useQuery({
    queryKey: ['calendar'],
    queryFn: getCalendar,
    staleTime: ({ state }) => calendarStaleTime(state.data),
  });
