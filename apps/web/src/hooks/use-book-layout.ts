import type { BookView } from '@personal-assistant/api-client';
import { findBookLayout, type BookLayout } from '@personal-assistant/shared';
import { useSyncExternalStore } from 'react';

const CHANGED = 'book-layout-changed';

const keyOf = (view: BookView) => `book-layout-${view}`;

function subscribe(onChange: () => void) {
  // The first is our own event, because browsers only tell other windows.
  const events = [CHANGED, 'storage'];
  events.forEach((event) => window.addEventListener(event, onChange));
  return () =>
    events.forEach((event) => window.removeEventListener(event, onChange));
}

/**
 * How a tab shows its books. The choice is kept in this browser and not in the
 * API, because what suits one screen may not suit another. A browser that blocks
 * this storage also blocks the session's cookie, so nothing here allows for it.
 */
export function useBookLayout(view: BookView) {
  const chosen = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(keyOf(view)),
    () => null,
  );
  function setLayout(layout: BookLayout) {
    localStorage.setItem(keyOf(view), layout);
    window.dispatchEvent(new Event(CHANGED));
  }
  return [findBookLayout(view, chosen), setLayout] as const;
}
