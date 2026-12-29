import { useQuery, useQueryClient } from '@tanstack/react-query';
import { taskQuery } from '@/lib/api';
import { findInLists } from '@/lib/saved-lists';

/** A task, from the saved copy until it has loaded. */
export function useTask(id: string) {
  const queryClient = useQueryClient();
  const find = () => findInLists(queryClient, 'tasks', id);
  return useQuery({
    ...taskQuery(id),
    // Shown at once, and the only copy when there is no connection.
    initialData: () => find()?.item,
    initialDataUpdatedAt: () => find()?.updatedAt,
  });
}
