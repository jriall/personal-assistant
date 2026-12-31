import type { ReactNode } from 'react';

/**
 * A row of the homepage. What is in front of the text says what kind of thing it
 * is, and has the same width as the circle of a task, so that all titles line up.
 */
export const HomeRow = ({
  icon,
  children,
}: {
  icon: ReactNode;
  children: ReactNode;
}) => (
  <div className="flex gap-2">
    {/* Level with the first line of a long title. */}
    <span className="flex h-8 w-8 shrink-0 items-center justify-center max-wide:size-11 pointer-coarse:h-11">
      {icon}
    </span>
    <div className="flex min-w-0 flex-1 flex-col py-1 wrap-anywhere max-wide:py-2.5 pointer-coarse:py-2.5">
      {children}
    </div>
  </div>
);

/** For a row under Today that is not a task, to be as high as one. */
export const todayRow =
  'flex min-h-14 flex-col justify-center border-b wide:py-1.5';
