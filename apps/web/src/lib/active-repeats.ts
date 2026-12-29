import type { RecurringTask } from '@personal-assistant/api-client';
import { describeActiveRepeats } from '@personal-assistant/shared';
import { toast } from '@/components/ui/toast';
import { listActiveRecurringTasks } from '@/lib/api';
import { LONG_TIMEOUT } from '@/lib/notify';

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
  const description = describeActiveRepeats(length);
  if (description)
    toast.update(toastId, { description, timeout: LONG_TIMEOUT });
}
