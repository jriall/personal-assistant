import type { Task } from '@personal-assistant/api-client';
import { describeFollowing, formatNear } from '@personal-assistant/shared';
import type { QueryClient } from '@tanstack/react-query';
import { toast } from '@/components/ui/toast';
import { changeOptions } from '@/hooks/use-change';
import { getRecurringTask, updateTask } from '@/lib/api';

/** Long enough to read the date and choose to skip it. */
const TIMEOUT = 10_000;

/**
 * After a task that repeats is finished, says when the next one is due. Offers
 * to skip that one if it is unusually soon.
 */
export async function addNextToToast(
  queryClient: QueryClient,
  toastId: string,
  { recurrence, completedAt }: Task,
) {
  if (!recurrence || !completedAt) return;
  const id = recurrence.recurringTaskId;
  // Not through the cache, because refreshing the page would cancel it.
  const recurring = await getRecurringTask(id);
  const { upcoming } = recurring;
  toast.update(toastId, {
    description: describeFollowing(recurring),
    timeout: TIMEOUT,
    ...(upcoming?.isCloseToLast &&
      upcoming.nextIfSkipped && {
        actionProps: {
          children: `Skip to ${formatNear(upcoming.nextIfSkipped)}`,
          onClick: () => {
            toast.close(toastId);
            const options = skipOptions(queryClient, upcoming.taskId);
            // Not from a component, because the task's row may have gone.
            void queryClient
              .getMutationCache()
              .build(queryClient, options)
              .execute()
              // Already shown in a toast.
              .catch(() => undefined);
          },
        },
      }),
  });
}

/** Skipping is recorded as deciding not to do it. */
export const skipOptions = (queryClient: QueryClient, taskId: string) =>
  changeOptions(
    queryClient,
    { verb: 'skip', item: 'task' },
    ['tasks', 'recurring-tasks'],
    () => updateTask(taskId, { status: 'not_doing' }),
    (toastId, saved) => addNextToToast(queryClient, toastId, saved),
  );
