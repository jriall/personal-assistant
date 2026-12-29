import type { FilterCounts } from '@personal-assistant/api-client';
import { keepPreviousData, useQuery } from '@tanstack/react-query';

type Counts<Name extends string> = Record<Name, FilterCounts>;

/** Counts the items that a choice would show, or undefined if not known. */
export type CountItems<Value> = (value: Value) => number | undefined;

/**
 * How many items each choice of each filter would show. A failure only leaves
 * the numbers out, because the filters work without them.
 */
export function useFilterCounts<Name extends string, Query extends object>(
  /** The key of the list, so that its changes refresh the counts too. */
  list: 'tasks' | 'projects' | 'books' | 'notes',
  query: Query,
  load: (query: Query) => Promise<Counts<Name>>,
  { enabled }: { enabled: boolean },
) {
  const { data } = useQuery({
    queryKey: [list, 'counts', query],
    queryFn: () => load(query),
    enabled,
    // Otherwise the numbers would vanish as a list of choices closes.
    placeholderData: keepPreviousData,
  });
  return (name: Name): CountItems<string | null> =>
    (value) => {
      if (!data) return undefined;
      const { total, values } = data[name];
      if (value === null) return total;
      return values.find((counted) => counted.value === value)?.count ?? 0;
    };
}
