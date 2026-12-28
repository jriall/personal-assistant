import { useLayoutEffect, useRef } from 'react';

const DURATION = 200;

/**
 * Slides the rows of a table into place after a change moves them, so that
 * they do not jump. Give the result to the table's body.
 */
export function useSlideRows(
  /** What the rows show. */
  items: unknown,
  /**
   * Which filter and sort the items are for. Different ones replace the rows
   * at once, because many rows crossing each other would be hard to follow.
   */
  listKey: string,
) {
  const ref = useRef<HTMLTableSectionElement>(null);
  const before = useRef({ listKey, tops: new Map<HTMLElement, number>() });

  useLayoutEffect(() => {
    const body = ref.current;
    if (!body) return;
    const measure = () =>
      new Map([...body.rows].map((row) => [row, row.offsetTop] as const));
    const tops = measure();
    if (
      before.current.listKey === listKey &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      for (const [row, top] of tops) {
        const distance = (before.current.tops.get(row) ?? top) - top;
        if (distance === 0) continue;
        row.animate(
          { transform: [`translateY(${distance}px)`, 'translateY(0)'] },
          // Added to a slide that has not finished, so that it does not jump.
          { duration: DURATION, easing: 'ease-out', composite: 'add' },
        );
      }
    }
    before.current = { listKey, tops };

    // Rows also move when text wraps differently, such as in a narrower window.
    const observer = new ResizeObserver(() => {
      before.current = { listKey, tops: measure() };
    });
    observer.observe(body);
    return () => observer.disconnect();
  }, [items, listKey]);

  return ref;
}
