import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Opens and closes what is inside, moving what is below it. It is already open
 * if it starts that way, unless it `isNew`. Its children stay until it closes.
 */
export function Collapse({
  isOpen,
  isNew = false,
  onClosed,
  children,
}: {
  isOpen: boolean;
  isNew?: boolean;
  onClosed?: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [isPresent, setIsPresent] = useState(isOpen);
  const [animatesIn, setAnimatesIn] = useState(isNew);
  if (isOpen && !isPresent) {
    setIsPresent(true);
    setAnimatesIn(true);
  }

  useLayoutEffect(() => {
    if (isOpen || !isPresent) return;
    let isCurrent = true;
    const close = () => {
      if (!isCurrent) return;
      setIsPresent(false);
      onClosed?.();
    };
    // There is nothing to wait for in the unit tests, which have no animations.
    const animations = ref.current?.getAnimations?.() ?? [];
    if (animations.length === 0) close();
    else {
      void Promise.allSettled(animations.map(({ finished }) => finished)).then(
        close,
      );
    }
    return () => {
      isCurrent = false;
    };
    // `onClosed` is only called, so a new one does not need to start again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, isPresent]);

  if (!isPresent) return null;
  return (
    <div
      ref={ref}
      inert={!isOpen}
      className={cn(
        'grid grid-rows-[minmax(0,1fr)]',
        !isOpen ? 'animate-collapse' : animatesIn && 'animate-expand',
      )}
    >
      {/* Only hides what does not fit while it moves, so that the ring around a
          focused button is not cut off. */}
      <div className="min-h-0 min-w-0">{children}</div>
    </div>
  );
}
