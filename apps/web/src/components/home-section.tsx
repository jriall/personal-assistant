import type { ReactNode } from 'react';

/** Part of the homepage. Left out while there is nothing in it. */
export const HomeSection = ({
  title,
  link,
  isNested = false,
  children,
}: {
  title: string;
  /** To everything that the section shows part of. */
  link?: ReactNode;
  /** Whether it is within another section, whose title stands out more. */
  isNested?: boolean;
  children: ReactNode;
}) => (
  <section aria-label={title} className="not-has-[li,a,button]:hidden">
    <div className="flex min-h-9 items-center justify-between gap-4">
      {isNested ? (
        <h3 className="font-semibold">{title}</h3>
      ) : (
        <h2 className="text-xl font-semibold">{title}</h2>
      )}
      {link}
    </div>
    <div className="pt-1">{children}</div>
  </section>
);
