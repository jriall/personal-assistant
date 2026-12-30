import { useLayoutEffect, useRef } from 'react';
import { fadeIn, slideFrom } from '@/lib/motion';

type Rows = { listKey: string; tops: Map<HTMLElement, number> };

/**
 * Slides the rows of a list or table into place after a change moves them, so that
 * they do not jump, and fades in new ones. Give the result to what holds them,
 * such as the table's body.
 */
export function useSlideRows<Container extends HTMLElement>(
  /** What the rows show, or undefined until it has loaded. */
  items: unknown,
  /**
   * Which filter and sort the items are for. Different ones replace the rows
   * at once, because many rows crossing each other would be hard to follow.
   */
  listKey: string,
) {
  const ref = useRef<Container>(null);
  const before = useRef<Rows>(null);

  useLayoutEffect(() => {
    if (items === undefined) return;
    const body = ref.current;
    // An empty list has no table.
    const measure = () => ({
      listKey,
      tops: new Map(
        [...(body?.children ?? [])].flatMap((row) =>
          row instanceof HTMLElement ? [[row, row.offsetTop] as const] : [],
        ),
      ),
    });
    const now = measure();
    if (before.current?.listKey === listKey) {
      for (const [row, top] of now.tops) {
        const topBefore = before.current.tops.get(row);
        if (topBefore === undefined) fadeIn(row);
        else if (topBefore !== top) {
          slideFrom(row, `translateY(${topBefore - top}px)`);
        }
      }
    }
    before.current = now;
    if (!body) return;

    // Rows also move when text wraps differently, such as in a narrower window.
    const observer = new ResizeObserver(() => {
      before.current = measure();
    });
    observer.observe(body);
    return () => observer.disconnect();
  }, [items, listKey]);

  return ref;
}
