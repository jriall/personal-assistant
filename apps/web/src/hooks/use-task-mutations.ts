import type { Task, UpdateTask } from '@personal-assistant/api-client';
import { dayAfter, today } from '@personal-assistant/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useArchiveOrRestore, useChange } from '@/hooks/use-change';
import { archiveTask, createTask, restoreTask, updateTask } from '@/lib/api';
import { addNextToToast, skipOptions } from '@/lib/next-task';

export const useCreateTask = () =>
  useChange({ verb: 'create', item: 'task' }, ['tasks'], createTask);

/** `property` names what is being changed, for the toast. */
export function useUpdateTask(task: Task, property: string) {
  const queryClient = useQueryClient();
  const change = { verb: 'update', item: 'task', property } as const;
  return useChange(
    change,
    // A recurring task shows its upcoming one, and finishing it shows the next.
    ['tasks', 'recurring-tasks'],
    (body: UpdateTask) => updateTask(task.id, body),
    {
      followUp: async (toastId, saved, { status, finishedOn }) => {
        // Correcting the day can move the next one.
        if (status || finishedOn) {
          await addNextToToast(queryClient, toastId, saved);
        }
      },
      undo: ({ status }) => status && { change, run: () => returnStatus(task) },
    },
  );
}

/** Makes a task due tomorrow, whenever it was due before. */
export function usePostponeTask({ id, dueDate }: Task) {
  const change = {
    verb: 'update',
    item: 'task',
    property: 'due date',
  } as const;
  return useChange(
    change,
    ['tasks', 'recurring-tasks'],
    () => updateTask(id, { dueDate: dayAfter(today()) }),
    { undo: () => ({ change, run: () => updateTask(id, { dueDate }) }) },
  );
}

/** Returns a task to the status it has here, after that was changed. */
const returnStatus = ({ id, status, finishedOn }: Task) =>
  updateTask(id, {
    status,
    // Otherwise finishing it again would say that it was today.
    ...(finishedOn && { finishedOn }),
  });

/** Skips a task that belongs to a recurring task, which shows the next. */
export const useSkipTask = (task: Task) =>
  useMutation(
    skipOptions(useQueryClient(), task.id, () => ({
      change: { verb: 'restore', item: 'task' },
      run: () => returnStatus(task),
    })),
  );

/** Archives an active task, or restores an archived one. */
export function useArchiveOrRestoreTask(task: Task) {
  const queryClient = useQueryClient();
  // Archiving an open one that repeats skips it. A finished one is only put
  // away.
  const isSkipped = task.recurrence !== null && !task.completedAt;
  return useArchiveOrRestore(
    'task',
    task,
    ['tasks', 'recurring-tasks'],
    { archive: archiveTask, restore: restoreTask },
    isSkipped
      ? {
          followUp: (toastId, saved) =>
            addNextToToast(queryClient, toastId, saved),
          // Also takes it out of the archive. Restoring it would lose that it
          // was in progress.
          undo: () => returnStatus(task),
        }
      : undefined,
  );
}
