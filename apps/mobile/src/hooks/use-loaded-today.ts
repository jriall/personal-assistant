import { fromDate } from '@personal-assistant/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import { useToday } from '@/hooks/use-today';
import { isFromThisRun } from '@/lib/saved-lists';

/**
 * What a query about habits loaded today. Its words and numbers are about that
 * day, and only the API can work them out again, so a copy from another day is
 * left out.
 */
export function useLoadedToday<Data>(
  query: Pick<
    UseQueryResult<Data>,
    'data' | 'dataUpdatedAt' | 'isPlaceholderData'
  >,
) {
  const today = useToday();
  const { data, dataUpdatedAt } = query;
  const isFromToday = fromDate(new Date(dataUpdatedAt)) === today;
  return {
    // What stays on the screen while something else loads has no time.
    data: isFromToday || query.isPlaceholderData ? data : undefined,
    /** False for an old copy, whose totals could replace newer ones. */
    canRecord: isFromToday && isFromThisRun(dataUpdatedAt),
  };
}
