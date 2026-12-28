import { useSyncExternalStore } from 'react';

const SEARCHED = 'searched';

const readText = () =>
  new URLSearchParams(window.location.hash.slice(1)).get('q') ?? '';

function subscribe(onChange: () => void) {
  // The first is our own event, because changing the address does not send one.
  const events = [SEARCHED, 'popstate', 'hashchange'];
  events.forEach((event) => window.addEventListener(event, onChange));
  return () =>
    events.forEach((event) => window.removeEventListener(event, onChange));
}

function search(text: string) {
  if (text === readText()) return;
  // Not `location.hash`, which Next.js cannot return to from another page.
  window.history.pushState(null, '', `#${new URLSearchParams({ q: text })}`);
  window.dispatchEvent(new Event(SEARCHED));
}

/**
 * What was searched for, which is kept in the address so that reloading and
 * going back work. It is after the #, which browsers never send, because
 * servers log the rest of the address.
 */
export const useSearchText = () => ({
  text: useSyncExternalStore(subscribe, readText, () => ''),
  search,
});
