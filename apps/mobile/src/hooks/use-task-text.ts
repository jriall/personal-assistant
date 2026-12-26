import type { Task } from '@personal-assistant/api-client';
import { Autosave, isRefusal } from '@personal-assistant/shared';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { taskQuery, updateTask } from '@/lib/api';
import { showFailure } from '@/lib/toast';

type Field = 'title' | 'description';

/**
 * Text that is open or not yet saved. What could not be saved stays here after
 * leaving its screen, so that opening the task again shows it.
 */
const autosaves = new Map<string, Autosave>();
const openKeys = new Set<string>();

async function save(
  queryClient: QueryClient,
  id: string,
  field: Field,
  text: string,
) {
  const task = await updateTask(id, { [field]: text || null });
  // A request that started before the save could bring back the old text.
  await queryClient.cancelQueries({ queryKey: ['tasks'] });
  queryClient.setQueryData(taskQuery(id).queryKey, task);
  void queryClient.invalidateQueries({ queryKey: ['tasks'] });
}

function open(queryClient: QueryClient, task: Task, field: Field) {
  const key = `${task.id} ${field}`;
  const existing = autosaves.get(key);
  if (existing) return existing;
  const autosave = new Autosave({
    saved: task[field] ?? '',
    save: (text) => save(queryClient, task.id, field, text),
    canRetry: (error) => !isRefusal(error),
  });
  autosaves.set(key, autosave);
  let isReported = false;
  autosave.subscribe(() => {
    if (openKeys.has(key)) isReported = false;
    else if (!autosave.hasUnsaved) autosaves.delete(key);
    else if (autosave.status.state === 'failed' && !isReported) {
      // Its screen can no longer show this. Trying again does not repeat it.
      isReported = true;
      showFailure(
        { verb: 'update', item: 'task', property: field },
        autosave.status.error,
      );
    }
  });
  return autosave;
}

/** Text that saves itself a moment after typing stops. */
export function useTaskText(task: Task, field: Field) {
  const queryClient = useQueryClient();
  const [autosave] = useState(() => open(queryClient, task, field));
  const [text, setText] = useState(autosave.latest);
  const status = useSyncExternalStore(autosave.subscribe, autosave.getStatus);

  useEffect(() => {
    const key = `${task.id} ${field}`;
    autosaves.set(key, autosave);
    openKeys.add(key);
    // Android may stop the app at any time once it is in the background.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') void autosave.flush();
    });
    return () => {
      subscription.remove();
      openKeys.delete(key);
      if (autosave.hasUnsaved) void autosave.flush();
      else autosaves.delete(key);
    };
  }, [task.id, field, autosave]);

  // Shows text that was changed on another device, unless some here is unsaved.
  useEffect(() => {
    const check = () => {
      // The cache, because `task` can be a moment behind a save.
      const latest = queryClient.getQueryData(taskQuery(task.id).queryKey);
      const stored = latest?.[field] ?? '';
      if (!latest || autosave.hasUnsaved || stored === autosave.stored) return;
      autosave.accept(stored);
      setText(stored);
    };
    const stops = [
      queryClient.getQueryCache().subscribe(check),
      autosave.subscribe(check),
    ];
    return () => stops.forEach((stop) => stop());
  }, [queryClient, task.id, field, autosave]);

  return {
    text,
    status,
    change(next: string) {
      setText(next);
      autosave.change(() => {
        const isEmpty = next.trim() === '';
        if (field === 'title') return isEmpty ? autosave.stored : next.trim();
        return isEmpty ? '' : next;
      });
    },
    /** Saves at once. A title that was emptied returns to the old one. */
    finish() {
      if (field === 'title' && text.trim() === '') setText(autosave.latest);
      void autosave.flush();
    },
  };
}
