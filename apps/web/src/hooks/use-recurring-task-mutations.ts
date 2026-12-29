import type {
  RecurringTask,
  UpdateRecurringTask,
} from '@personal-assistant/api-client';
import type { Change } from '@personal-assistant/shared';
import { useChange } from '@/hooks/use-change';
import {
  createRecurringTask,
  pauseRecurringTask,
  restoreRecurringTask,
  resumeRecurringTask,
  stopRecurringTask,
  updateRecurringTask,
} from '@/lib/api';

/** Each of these can also change, show or hide its upcoming task. */
const useRecurringChange = <Result, Variables = void>(
  verb: Change['verb'],
  mutationFn: (variables: Variables) => Promise<Result>,
) =>
  useChange(
    { verb, item: 'recurring task' },
    ['tasks', 'recurring-tasks'],
    mutationFn,
  );

export const useCreateRecurringTask = () =>
  useRecurringChange('create', createRecurringTask);

export const useUpdateRecurringTask = ({ id }: RecurringTask) =>
  useRecurringChange('update', (body: UpdateRecurringTask) =>
    updateRecurringTask(id, body),
  );

export const usePauseRecurringTask = ({ id }: RecurringTask) =>
  useRecurringChange('pause', () => pauseRecurringTask(id));

/** Takes the date that its next task is due, if it needs one. */
export const useResumeRecurringTask = ({ id }: RecurringTask) =>
  useRecurringChange('resume', (dueDate: string | undefined) =>
    resumeRecurringTask(id, dueDate),
  );

/** Its upcoming task stays open as the last one. */
export const useStopRecurringTask = ({ id }: RecurringTask) =>
  useRecurringChange('stop', () => stopRecurringTask(id));

/** Stops a recurring task, and archives its upcoming one as well. */
export const useStopAndArchive = (id: string) =>
  useRecurringChange('stop', () => stopRecurringTask(id, true));

/** Takes the date that its next task is due, if it needs one. */
export const useRestoreRecurringTask = ({ id }: RecurringTask) =>
  useRecurringChange('restore', (dueDate: string | undefined) =>
    restoreRecurringTask(id, dueDate),
  );
