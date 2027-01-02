import type { BookView } from '@personal-assistant/api-client';
import { bookViews, type BookLayout } from '@personal-assistant/shared';
import * as SecureStore from 'expo-secure-store';

// How each tab shows its books is kept on this phone and not in the API, because
// what suits one screen may not suit another. It is not secret, but this storage
// is already in the app and can be read before the first render.

const keyOf = (view: BookView) => `book-layout-${view}`;

function readLayout(view: BookView) {
  try {
    return SecureStore.getItem(keyOf(view));
  } catch {
    // Android could not decrypt it. The tab opens as it does at first.
    return null;
  }
}

/** What was chosen for each view, which may not be a layout that is known. */
export const getSavedLayouts = (): Partial<Record<BookView, string | null>> =>
  Object.fromEntries(bookViews.map(({ view }) => [view, readLayout(view)]));

export function saveLayout(view: BookView, layout: BookLayout) {
  try {
    SecureStore.setItem(keyOf(view), layout);
  } catch {
    // At worst it is forgotten when the app closes.
  }
}
