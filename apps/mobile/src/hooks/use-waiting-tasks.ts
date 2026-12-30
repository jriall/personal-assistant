import type { ListTasks } from '@personal-assistant/api-client';
import {
  focusManager,
  useQuery,
  type QueryClient,
} from '@tanstack/react-query';
import { addNetworkStateListener } from 'expo-network';
import { useEffect } from 'react';
import { useToday } from '@/hooks/use-today';
import { projectsQuery } from '@/lib/api';
import { matchesPlace, matchesView } from '@/lib/filters';
import {
  sendWaitingTasks,
  subscribeToWaitingTasks,
  useAllWaitingTasks,
} from '@/lib/waiting-tasks';

/** Android does not always say when there is a connection again. */
const RETRY_INTERVAL = 60_000;

/**
 * Sends the tasks that are waiting when the app opens, when returning to it,
 * when there is a connection again, when another is added, and every minute.
 */
export function useSendWaitingTasks(
  queryClient: QueryClient,
  isSignedIn: boolean,
) {
  useEffect(() => {
    if (!isSignedIn) return;
    const send = () => void sendWaitingTasks(queryClient);
    send();
    const network = addNetworkStateListener(({ isConnected }) => {
      if (isConnected) send();
    });
    const timer = setInterval(send, RETRY_INTERVAL);
    const stops = [
      () => clearInterval(timer),
      () => network.remove(),
      subscribeToWaitingTasks(send),
      focusManager.subscribe((isFocused) => {
        if (isFocused) send();
      }),
    ];
    return () => stops.forEach((stop) => stop());
  }, [queryClient, isSignedIn]);
}

/**
 * Those that a list would show, newest first. One that was refused is in every
 * list of tasks, except those of other projects and areas, so that it is seen.
 */
export function useWaitingTasks(
  { view = 'active', projectId, areaId }: ListTasks,
  /** What the list shows already, which can include some of them for a moment. */
  listed: { id: string }[] = [],
) {
  const today = useToday();
  const projects = useQuery(projectsQuery);
  const areaOf = (id: string) =>
    projects.data?.find((project) => project.id === id)?.areaId ?? null;
  const isWholeList = !projectId && !areaId;
  return useAllWaitingTasks()
    .filter(
      ({ task, refusal }) =>
        ((refusal !== undefined && isWholeList) ||
          matchesView(task, view, today)) &&
        matchesPlace(
          {
            projectId: task.projectId,
            areaId: task.projectId ? areaOf(task.projectId) : task.areaId,
          },
          { projectId: projectId ?? null, areaId: areaId ?? null },
        ) &&
        !listed.some(({ id }) => id === task.id),
    )
    .reverse();
}
