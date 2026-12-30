import { today } from '@personal-assistant/shared';
import {
  focusManager,
  useIsRestoring,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { useEffect } from 'react';
import {
  areaListQuery,
  areasQuery,
  birthdaysQuery,
  habitDaysQuery,
  habitsQuery,
  booksQuery,
  notificationsQuery,
  openTaskViews,
  projectListQuery,
  projectsQuery,
  recurringTasksQuery,
  savedBookViews,
  savedNotesQuery,
  tasksQuery,
} from '@/lib/api';
import { weekRange } from '@/lib/habits';

const staleTime = 60_000;

function loadLists(queryClient: QueryClient) {
  for (const view of [...openTaskViews, 'due_soon'] as const) {
    void queryClient.prefetchQuery({ ...tasksQuery({ view }), staleTime });
  }
  for (const view of savedBookViews) {
    void queryClient.prefetchQuery({ ...booksQuery({ view }), staleTime });
  }
  void queryClient.prefetchQuery({ ...savedNotesQuery, staleTime });
  void queryClient.prefetchQuery({ ...recurringTasksQuery, staleTime });
  void queryClient.prefetchQuery({ ...projectsQuery, staleTime });
  void queryClient.prefetchQuery({ ...areasQuery, staleTime });
  void queryClient.prefetchQuery({ ...birthdaysQuery, staleTime });
  void queryClient.prefetchQuery({ ...notificationsQuery, staleTime });
  void queryClient.prefetchQuery({ ...habitsQuery, staleTime });
  const { range } = weekRange(today());
  void queryClient.prefetchQuery({ ...habitDaysQuery(range), staleTime });
  const active = { view: 'active' } as const;
  void queryClient.prefetchQuery({ ...projectListQuery(active), staleTime });
  void queryClient.prefetchQuery({ ...areaListQuery(active), staleTime });
}

/**
 * Loads the main lists before they are opened, so that they can be shown
 * without a connection. Repeats when returning to the app and after changes.
 */
export function useLoadAhead() {
  const queryClient = useQueryClient();
  const isRestoring = useIsRestoring();

  useEffect(() => {
    if (isRestoring) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = () => loadLists(queryClient);
    load();
    const stops = [
      focusManager.subscribe((isFocused) => {
        if (isFocused) load();
      }),
      queryClient.getQueryCache().subscribe((event) => {
        if (event.type !== 'updated' || event.action.type !== 'invalidate')
          return;
        // Dismissing one changes nothing else.
        if (event.query.queryKey[0] === notificationsQuery.queryKey[0]) return;
        // Waits for a pause, because text saves often while typing.
        clearTimeout(timer);
        timer = setTimeout(load, 3000);
      }),
    ];
    return () => {
      clearTimeout(timer);
      stops.forEach((stop) => stop());
    };
  }, [queryClient, isRestoring]);
}
