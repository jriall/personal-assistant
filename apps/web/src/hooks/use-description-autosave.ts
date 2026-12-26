import type { Task } from '@personal-assistant/api-client';
import { DESCRIPTION_MAX, RequestError } from '@personal-assistant/shared';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useEffect, useEffectEvent, useState } from 'react';
import { updateTask } from '@/lib/api';
import { Autosave } from '@/lib/autosave';
import { notifyFailure } from '@/lib/notify';

/**
 * Descriptions that are open or not yet saved, by task ID. One that could not
 * be saved stays here after leaving its page, so reopening the task shows it.
 */
const autosaves = new Map<string, Autosave>();
const openIds = new Set<string>();
/** Failures already reported, so that trying again does not repeat them. */
const reportedIds = new Set<string>();

async function save(queryClient: QueryClient, id: string, text: string) {
  if (text.length > DESCRIPTION_MAX) {
    const count = (value: number) => value.toLocaleString('en-GB');
    throw new RequestError(
      `It has ${count(text.length)} characters, and the most is ${count(DESCRIPTION_MAX)}.`,
      400,
    );
  }
  const { description, updatedAt } = await updateTask(id, {
    description: text || null,
  });
  // A request that started before the save could bring back the old text, so
  // start it again. It may be fetching another property that has changed.
  const query = { queryKey: ['tasks', id], exact: true };
  const isFetching = queryClient.isFetching(query) > 0;
  await queryClient.cancelQueries(query);
  queryClient.setQueryData<Task>(
    query.queryKey,
    (task) => task && { ...task, description, updatedAt },
  );
  // Lists refresh when they are next opened, rather than on every save.
  void queryClient.invalidateQueries({
    queryKey: ['tasks'],
    refetchType: 'none',
  });
  if (isFetching) void queryClient.refetchQueries(query);
}

function open(queryClient: QueryClient, task: Task) {
  const existing = autosaves.get(task.id);
  if (existing) return existing;
  const autosave = new Autosave({
    saved: task.description ?? '',
    save: (text) => save(queryClient, task.id, text),
    // The owner can sign in again in another tab, which keeps the text.
    canRetry: (error) =>
      !(error instanceof RequestError) ||
      error.status >= 500 ||
      error.status === 401,
  });
  autosaves.set(task.id, autosave);
  autosave.subscribe(() => {
    if (!openIds.has(task.id)) finish(task.id, autosave);
  });
  return autosave;
}

/** After leaving the page, reports a failed save, which it can no longer show. */
function finish(id: string, autosave: Autosave) {
  const { status, hasUnsaved } = autosave;
  if (!hasUnsaved) {
    autosaves.delete(id);
    reportedIds.delete(id);
  } else if (status.state === 'failed' && !reportedIds.has(id)) {
    reportedIds.add(id);
    notifyFailure(
      { verb: 'update', item: 'task', property: 'description' },
      status.error,
    );
  }
}

function warnBeforeClosing(event: BeforeUnloadEvent) {
  if (![...autosaves.values()].some(({ hasUnsaved }) => hasUnsaved)) return;
  saveAll();
  event.preventDefault();
}

function saveAll() {
  for (const autosave of autosaves.values()) void autosave.flush();
}

const saveWhenHidden = () => {
  if (document.visibilityState === 'hidden') saveAll();
};

let isListening = false;

/** Never removed, because saving can outlast the page of the task. */
function listen() {
  if (isListening) return;
  isListening = true;
  window.addEventListener('beforeunload', warnBeforeClosing);
  window.addEventListener('online', saveAll);
  document.addEventListener('visibilitychange', saveWhenHidden);
}

/**
 * `onChangedElsewhere` is called when the server has a different description
 * and nothing here is unsaved.
 */
export function useDescriptionAutosave(
  task: Task,
  onChangedElsewhere: (description: string) => void,
) {
  const queryClient = useQueryClient();
  const [autosave] = useState(() => open(queryClient, task));

  useEffect(() => {
    listen();
    // React runs this twice in development, with the clean-up in between.
    autosaves.set(task.id, autosave);
    openIds.add(task.id);
    reportedIds.delete(task.id);
    return () => {
      openIds.delete(task.id);
      void autosave.flush();
      finish(task.id, autosave);
    };
  }, [task.id, autosave]);

  const notifyChanged = useEffectEvent(onChangedElsewhere);
  useEffect(() => {
    // Reads the cache rather than `task`, which can be a moment behind a save.
    const check = () => {
      const latest = queryClient.getQueryData<Task>(['tasks', task.id]);
      if (!latest || autosave.hasUnsaved) return;
      const description = latest.description ?? '';
      if (description === autosave.stored) return;
      autosave.accept(description);
      notifyChanged(description);
    };
    const stops = [
      queryClient.getQueryCache().subscribe(check),
      // Unsaved text may have hidden a change until now.
      autosave.subscribe(check),
    ];
    return () => stops.forEach((stop) => stop());
  }, [queryClient, task.id, autosave]);

  return autosave;
}
