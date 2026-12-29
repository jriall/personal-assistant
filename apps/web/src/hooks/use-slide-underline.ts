import { useLayoutEffect, useRef } from 'react';
import { slideFrom } from '@/lib/motion';

/**
 * Slides the line under the current tab from the one before it. Give the first
 * result to the row of tabs, and the second to the line, inside the current tab.
 */
export function useSlideUnderline(currentIndex: number) {
  const row = useRef<HTMLElement>(null);
  const line = useRef<HTMLSpanElement>(null);
  const before = useRef(currentIndex);

  useLayoutEffect(() => {
    const from = row.current?.children[before.current];
    const to = row.current?.children[currentIndex];
    before.current = currentIndex;
    if (from === to || !line.current) return;
    if (!(from instanceof HTMLElement) || !(to instanceof HTMLElement)) return;
    const distance = from.offsetLeft - to.offsetLeft;
    const scale = from.offsetWidth / to.offsetWidth;
    slideFrom(line.current, `translateX(${distance}px) scaleX(${scale})`);
  }, [currentIndex]);

  return [row, line] as const;
}
