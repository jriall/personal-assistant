import { useEffect, useRef, type FocusEvent } from 'react';

/**
 * Keeps keyboard users in a list when what they were on disappears, instead of
 * sending them back to the top of the page. Give the result to its container.
 */
export function useKeepFocus(content: unknown) {
  const ref = useRef<HTMLDivElement>(null);
  const lastFocused = useRef<Element>(null);

  useEffect(() => {
    const wasRemoved = lastFocused.current?.isConnected === false;
    if (wasRemoved && document.activeElement === document.body) {
      ref.current?.focus({ preventScroll: true });
    }
  }, [content]);

  return {
    ref,
    tabIndex: -1,
    onFocus: (event: FocusEvent) => {
      lastFocused.current = event.target;
    },
  };
}
