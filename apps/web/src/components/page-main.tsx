'use client';

import { usePathname } from 'next/navigation';
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { fadeIn } from '@/lib/motion';

/**
 * The part of the page below the header, which fades in when another page opens.
 * React's view transitions would ignore the browser's Back button, and clicks
 * while they run.
 */
export function PageMain({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const ref = useRef<HTMLElement>(null);
  const shown = useRef(pathname);

  useLayoutEffect(() => {
    if (shown.current === pathname) return;
    shown.current = pathname;
    if (ref.current) fadeIn(ref.current);
  }, [pathname]);

  return (
    // A cover is as wide as the window, which includes the scroll bar.
    <div className="overflow-x-clip">
      <main ref={ref} className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>
    </div>
  );
}
