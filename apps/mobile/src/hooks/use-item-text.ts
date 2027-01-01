import {
  Autosave,
  checkDescriptionLength,
  isRefusal,
} from '@personal-assistant/shared';
import {
  hashKey,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { reportError } from '@/lib/error-reports';
import { affectedLists } from '@/lib/item-changes';
import type { ItemText } from '@/lib/item-text';
import { showFailure } from '@/lib/toast';

/**
 * Text that is open or not yet saved. What could not be saved stays here after
 * leaving its screen, so that opening the item again shows it.
 */
const autosaves = new Map<string, Autosave>();
const openKeys = new Set<string>();

/** Whether closing the app now would lose any text, on any screen. */
export const hasUnsavedText = () =>
  [...autosaves.values()].some(({ hasUnsaved }) => hasUnsaved);

const keyOf = <Item>({ id, change }: ItemText<Item>) =>
  `${id} ${change.property}`;

async function save<Item>(
  queryClient: QueryClient,
  source: ItemText<Item>,
  text: string,
) {
  if (source.change.property === 'description')
    checkDescriptionLength(text, source.maxLength);
  const item = await source.save(text);
  // A request that started before the save could bring back the old text.
  await queryClient.cancelQueries({ queryKey: [`${source.change.item}s`] });
  // One that was already out of date is still missing another change.
  const copy =
    source.copy && !queryClient.getQueryState(source.copy)?.isInvalidated
      ? hashKey(source.copy)
      : undefined;
  source.store(queryClient, item);
  for (const name of affectedLists(source.change)) {
    void queryClient.invalidateQueries({
      queryKey: [name],
      predicate: ({ queryHash }) => queryHash !== copy,
    });
  }
}

function open<Item>(
  queryClient: QueryClient,
  source: ItemText<Item>,
  saved: string,
) {
  const key = keyOf(source);
  const existing = autosaves.get(key);
  if (existing) return existing;
  const autosave = new Autosave({
    saved,
    save: (text) => save(queryClient, source, text),
    canRetry: (error) => !isRefusal(error),
    onFailure: reportError,
  });
  autosaves.set(key, autosave);
  let isReported = false;
  autosave.subscribe(() => {
    if (openKeys.has(key)) isReported = false;
    else if (!autosave.hasUnsaved) autosaves.delete(key);
    else if (autosave.status.state === 'failed' && !isReported) {
      // Its screen can no longer show this. Trying again does not repeat it.
      isReported = true;
      showFailure(source.change, autosave.status.error);
    }
  });
  return autosave;
}

/**
 * Text that saves itself a moment after typing stops. Give the component a
 * `key`, because it keeps the first `text` it is given.
 */
export function useItemText<Item>(text: ItemText<Item>, saved: string) {
  const queryClient = useQueryClient();
  const [source] = useState(text);
  const [autosave] = useState(() => open(queryClient, source, saved));
  const [value, setValue] = useState(autosave.latest);
  const [version, setVersion] = useState(0);
  const status = useSyncExternalStore(autosave.subscribe, autosave.getStatus);

  useEffect(() => {
    const key = keyOf(source);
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
  }, [source, autosave]);

  // Shows text that was changed on another device, unless some here is unsaved.
  useEffect(() => {
    const check = () => {
      // The cache, because what was rendered can be a moment behind a save.
      const stored = source.find(queryClient);
      if (
        stored === undefined ||
        autosave.hasUnsaved ||
        stored === autosave.stored
      )
        return;
      autosave.accept(stored);
      setValue(stored);
      setVersion((current) => current + 1);
    };
    const stops = [
      queryClient.getQueryCache().subscribe(check),
      autosave.subscribe(check),
    ];
    return () => stops.forEach((stop) => stop());
  }, [queryClient, source, autosave]);

  return {
    value,
    /** Changes when the text is replaced by what another device wrote. */
    version,
    status,
    change(next: string) {
      setValue(next);
      autosave.change(() => {
        const trimmed = next.trim();
        if (trimmed === '') return source.isRequired ? autosave.stored : '';
        return source.isTrimmed ? trimmed : next;
      });
    },
    /** Saves at once. Required text that was emptied returns to the old text. */
    finish() {
      if (source.isRequired && value.trim() === '') setValue(autosave.latest);
      void autosave.flush();
    },
  };
}
