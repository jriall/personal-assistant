import type {
  CreateRecurringTask,
  UpdateRecurringTask,
} from '@personal-assistant/api-client';
import {
  createRecurringTask,
  pauseRecurringTask,
  restoreRecurringTask,
  resumeRecurringTask,
  stopRecurringTask,
  updateRecurringTask,
} from './api';
import type { ItemChange } from './item-changes';

const item = 'recurring task';

export const createRecurring = (body: CreateRecurringTask): ItemChange => ({
  change: { verb: 'create', item },
  run: () => createRecurringTask(body),
});

export const updateRecurring = (
  id: string,
  body: UpdateRecurringTask,
): ItemChange => ({
  change: { verb: 'update', item },
  run: () => updateRecurringTask(id, body),
});

export const pause = (id: string): ItemChange => ({
  change: { verb: 'pause', item },
  run: () => pauseRecurringTask(id),
});

/** `dueDate` is when its next task is due, if it needs a date. */
export const resume = (id: string, dueDate?: string): ItemChange => ({
  change: { verb: 'resume', item },
  run: () => resumeRecurringTask(id, dueDate),
});

/** Its upcoming task stays open as the last one. */
export const stop = (id: string): ItemChange => ({
  change: { verb: 'stop', item },
  run: () => stopRecurringTask(id),
});

/** Its upcoming task is archived as well. */
export const stopAndArchive = (id: string): ItemChange => ({
  change: { verb: 'stop', item },
  run: () => stopRecurringTask(id, true),
});

/** `dueDate` is when its next task is due, if it needs a date. */
export const restoreRecurring = (id: string, dueDate?: string): ItemChange => ({
  change: { verb: 'restore', item },
  run: () => restoreRecurringTask(id, dueDate),
});
