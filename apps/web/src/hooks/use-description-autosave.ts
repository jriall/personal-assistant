import type {
  Area,
  Book,
  Note,
  Project,
  Task,
} from '@personal-assistant/api-client';
import {
  Autosave,
  checkDescriptionLength,
  NOTE_DESCRIPTION_MAX,
  RequestError,
} from '@personal-assistant/shared';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useEffect, useEffectEvent, useState } from 'react';
import {
  updateArea,
  updateBook,
  updateNote,
  updateProject,
  updateTask,
} from '@/lib/api';
import { reportError } from '@/lib/error-reports';
import { notifyFailure } from '@/lib/notify';

type Item = Task | Book | Note | Project | Area;
export type DescribedKind = 'task' | 'book' | 'note' | 'project' | 'area';
export type DescribedItem = Pick<Item, 'id' | 'description'>;

const updates = {
  task: updateTask,
  book: updateBook,
  note: updateNote,
  project: updateProject,
  area: updateArea,
};

/**
 * The query that the page of an item reads it from. A project or area comes
 * from the list of them all, which other pages need too.
 */
const queryKeyOf = (kind: DescribedKind, id: string) =>
  kind === 'project' || kind === 'area' ? [`${kind}s`] : [`${kind}s`, id];

/**
 * Descriptions that are open or not yet saved, by the ID of their item, which
 * is unique among every kind. One that could not be saved stays here after
 * leaving its page, so reopening the page shows it.
 */
const autosaves = new Map<string, Autosave>();
const openIds = new Set<string>();
/** Failures already reported, so that trying again does not repeat them. */
const reportedIds = new Set<string>();

async function save(
  queryClient: QueryClient,
  kind: DescribedKind,
  id: string,
  text: string,
) {
  checkDescriptionLength(
    text,
    kind === 'note' ? NOTE_DESCRIPTION_MAX : undefined,
  );
  const { description, updatedAt } = await updates[kind](id, {
    description: text || null,
  });
  // A request that started before the save could bring back the old text, so
  // start it again. It may be fetching another property that has changed.
  const query = { queryKey: queryKeyOf(kind, id), exact: true };
  const isFetching = queryClient.isFetching(query) > 0;
  await queryClient.cancelQueries(query);
  const withSaved = (item: Item) =>
    item.id === id ? { ...item, description, updatedAt } : item;
  queryClient.setQueryData<Item | Item[]>(
    query.queryKey,
    (data) =>
      data && (Array.isArray(data) ? data.map(withSaved) : withSaved(data)),
  );
  // Lists refresh when they are next opened, rather than on every save.
  void queryClient.invalidateQueries({
    queryKey: [`${kind}s`],
    refetchType: 'none',
  });
  if (isFetching) void queryClient.refetchQueries(query);
}

function open(
  queryClient: QueryClient,
  kind: DescribedKind,
  { id, description }: DescribedItem,
) {
  const existing = autosaves.get(id);
  if (existing) return existing;
  const autosave = new Autosave({
    saved: description ?? '',
    save: (text) => save(queryClient, kind, id, text),
    // The owner can sign in again in another tab, which keeps the text.
    canRetry: (error) =>
      !(error instanceof RequestError) ||
      error.status >= 500 ||
      error.status === 401,
    onFailure: reportError,
  });
  autosaves.set(id, autosave);
  autosave.subscribe(() => {
    if (!openIds.has(id)) finish(kind, id, autosave);
  });
  return autosave;
}

/** After leaving the page, reports a failed save, which it can no longer show. */
function finish(kind: DescribedKind, id: string, autosave: Autosave) {
  const { status, hasUnsaved } = autosave;
  if (!hasUnsaved) {
    autosaves.delete(id);
    reportedIds.delete(id);
  } else if (status.state === 'failed' && !reportedIds.has(id)) {
    reportedIds.add(id);
    notifyFailure(
      { verb: 'update', item: kind, property: 'description' },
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

/** Never removed, because saving can outlast the page of the item. */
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
  kind: DescribedKind,
  item: DescribedItem,
  onChangedElsewhere: (description: string) => void,
) {
  const queryClient = useQueryClient();
  const { id } = item;
  const [autosave] = useState(() => open(queryClient, kind, item));

  useEffect(() => {
    listen();
    // React runs this twice in development, with the clean-up in between.
    autosaves.set(id, autosave);
    openIds.add(id);
    reportedIds.delete(id);
    return () => {
      openIds.delete(id);
      void autosave.flush();
      finish(kind, id, autosave);
    };
  }, [kind, id, autosave]);

  const notifyChanged = useEffectEvent(onChangedElsewhere);
  useEffect(() => {
    // Reads the cache rather than `item`, which can be a moment behind a save.
    const check = () => {
      const data = queryClient.getQueryData<Item | Item[]>(
        queryKeyOf(kind, id),
      );
      const latest = Array.isArray(data)
        ? data.find((candidate) => candidate.id === id)
        : data;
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
  }, [queryClient, kind, id, autosave]);

  return autosave;
}
