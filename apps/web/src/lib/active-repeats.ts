import type { RecurringTask } from '@personal-assistant/api-client';
import { toast } from '@/components/ui/toast';
import { listActiveRecurringTasks } from '@/lib/api';

/**
 * After archiving a project or area, says if recurring tasks still add to it,
 * because archiving does not stop them.
 */
export async function addRepeatsToToast(
  toastId: string,
  isInside: (recurring: RecurringTask) => boolean,
) {
  // Needs everything, to count them.
  const active = await listActiveRecurringTasks();
  const { length } = active.filter(
    (recurring) => recurring.pausedAt === null && isInside(recurring),
  );
  if (length === 0) return;
  toast.update(toastId, {
    description:
      length === 1
        ? '1 recurring task still adds tasks to it.'
        : `${length} recurring tasks still add tasks to it.`,
    timeout: 10_000,
  });
}
