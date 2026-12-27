import type { Task, TaskSort } from '@personal-assistant/api-client';
import type { Sort } from '@personal-assistant/shared';
import {
  keepPreviousData,
  useQueries,
  useQuery,
  type UseQueryResult,
} from '@tanstack/react-query';
import { useState } from 'react';
import { openTaskViews, tasksQuery } from '@/lib/api';

type Parent = { projectId: string } | { areaId: string };

/**
 * The tasks in a project or area that are not archived. Until they have loaded,
 * or if they cannot be, these are the open ones from the saved lists.
 */
export function useActiveTasks(parent: Parent) {
  const [sort, setSort] = useState<Sort<TaskSort>>({});
  const tasks = useQuery({
    ...tasksQuery({ view: 'active', ...parent, ...sort }),
    // Keeps the list in place while a new order loads.
    placeholderData: keepPreviousData,
  });
  const views = useQueries({
    // Only read here. They are loaded ahead.
    queries: openTaskViews.map((view) => ({
      ...tasksQuery({ view }),
      enabled: false,
    })),
  });
  // The API does the sorting, so there is nothing to show in another order.
  const saved = tasks.data || sort.sort ? undefined : openTasks(views, parent);
  return {
    items: tasks.data ?? saved?.items,
    /** True if completed tasks are missing. */
    isPartial: saved !== undefined,
    dataUpdatedAt: saved?.updatedAt ?? tasks.dataUpdatedAt,
    error: tasks.error,
    isFetching: tasks.isFetching,
    refetch: tasks.refetch,
    sort,
    setSort,
  };
}

function openTasks(views: UseQueryResult<Task[]>[], parent: Parent) {
  if (!views.every((view) => view.data)) return undefined;
  // A task can be in two lists, and the newest copy is the right one.
  const byId = new Map(
    [...views]
      .sort((a, b) => a.dataUpdatedAt - b.dataUpdatedAt)
      .flatMap((view) => view.data ?? [])
      .map((task) => [task.id, task]),
  );
  return {
    items: [...byId.values()]
      .filter((task) =>
        'projectId' in parent
          ? task.projectId === parent.projectId
          : task.areaId === parent.areaId,
      )
      // The order that the API uses.
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    updatedAt: Math.min(...views.map((view) => view.dataUpdatedAt)),
  };
}
