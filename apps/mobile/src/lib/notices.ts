import type { RecurringTask } from '@personal-assistant/api-client';
import {
  describeActiveRepeats,
  describeFollowing,
  formatNear,
} from '@personal-assistant/shared';
import { getRecurringTask, listActiveRecurringTasks, updateTask } from './api';
import type { ItemChange, Notice } from './item-changes';

/**
 * After finishing a task that repeats, says when the next one is due. Offers to
 * skip that one if it is unusually soon.
 */
export const describeNextTask: NonNullable<ItemChange['followUp']> = async (
  item,
) => {
  if (!('recurrence' in item) || !item.recurrence || !item.completedAt) return;
  const recurring = await getRecurringTask(item.recurrence.recurringTaskId);
  const text = describeFollowing(recurring);
  if (!text) return;
  const { upcoming } = recurring;
  const notice: Notice = { text };
  if (upcoming?.isCloseToLast && upcoming.nextIfSkipped) {
    notice.action = {
      label: `Skip to ${formatNear(upcoming.nextIfSkipped)}`,
      change: skip(upcoming.taskId),
    };
  }
  return notice;
};

/** Skipping is recorded as deciding not to do it. */
export const skip = (taskId: string): ItemChange => ({
  change: { verb: 'skip', item: 'task' },
  run: () => updateTask(taskId, { status: 'not_doing' }),
  followUp: describeNextTask,
});

/** Archiving a project or area does not stop the recurring tasks in it. */
export async function describeRepeatsIn(
  isInside: (recurring: RecurringTask) => boolean,
): Promise<Notice | undefined> {
  const active = await listActiveRecurringTasks();
  const text = describeActiveRepeats(
    active.filter(
      (recurring) => recurring.pausedAt === null && isInside(recurring),
    ).length,
  );
  return text ? { text } : undefined;
}
