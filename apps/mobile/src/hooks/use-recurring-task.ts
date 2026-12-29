import { useQuery, useQueryClient } from '@tanstack/react-query';
import { recurringTaskQuery } from '@/lib/api';
import { findInLists } from '@/lib/saved-lists';

/** A recurring task, from the saved copy until it has loaded. */
export function useRecurringTask(id: string) {
  const queryClient = useQueryClient();
  const find = () => findInLists(queryClient, 'recurring-tasks', id);
  return useQuery({
    ...recurringTaskQuery(id),
    initialData: () => find()?.item,
    initialDataUpdatedAt: () => find()?.updatedAt,
  });
}
