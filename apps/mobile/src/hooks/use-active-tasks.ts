import type { Task, TaskSort } from '@personal-assistant/api-client';
import type { Sort } from '@personal-assistant/shared';
import {
  useQueries,
  useQuery,
  type UseQueryResult,
} from '@tanstack/react-query';
import { useState } from 'react';
import { usePagedList, type SavedList } from '@/hooks/use-paged-list';
import {
  openTaskViews,
  taskPages,
  tasksQuery,
  taskTotalQuery,
} from '@/lib/api';

type Parent = { projectId: string } | { areaId: string };

export const UNFINISHED: Task['status'][] = ['not_started', 'in_progress'];

/**
 * The tasks in a project or area that are not archived. Finished ones are left
 * out until asked for, because those that repeat soon outnumber the others. Until they have loaded,
 * or if they cannot be, these are the open ones from the saved lists.
 */
export function useActiveTasks(parent: Parent) {
  const [sort, setSort] = useState<Sort<TaskSort>>({});
  const [showsFinished, setShowsFinished] = useState(false);
  const views = useQueries({
    // Only read here. They are loaded ahead.
    queries: openTaskViews.map((view) => ({
      ...tasksQuery({ view }),
      enabled: false,
    })),
  });
  // Asked for with the list, so that finishing the last task does not have to
  // wait to find out whether there are others.
  const total = useQuery(taskTotalQuery(parent));
  const list = usePagedList(
    taskPages({
      view: 'active',
      ...parent,
      ...sort,
      ...(!showsFinished && { status: UNFINISHED }),
    }),
    // The API does the sorting, so there is nothing to show in another order.
    sort.sort ? undefined : openTasks(views, parent, showsFinished),
  );
  const isEmpty = list.data?.items.length === 0;
  return {
    list,
    sort,
    setSort,
    showsFinished,
    setShowsFinished,
    /** True if there are not even finished ones. */
    hasNone: isEmpty && total.data === 0,
    /**
     * Finished tasks may be all that there is, so an empty list needs the
     * filter unless there are none. It is also kept when that cannot be found
     * out, but not shown while waiting, because it would often vanish again.
     */
    needsFilter: !isEmpty || (total.data !== 0 && !total.isLoading),
  };
}

function openTasks(
  views: UseQueryResult<Task[]>[],
  parent: Parent,
  isPartial: boolean,
): SavedList<Task> | undefined {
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
    // Completed tasks are not loaded ahead.
    isPartial,
  };
}
