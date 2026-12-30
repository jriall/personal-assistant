import type { ReactNode } from 'react';

/** Part of the homepage. */
export const HomeSection = ({
  title,
  link,
  children,
}: {
  title: string;
  /** To everything that the section shows part of. */
  link?: ReactNode;
  children: ReactNode;
}) => (
  <section aria-label={title}>
    <div className="flex min-h-9 items-center justify-between gap-4">
      <h2 className="text-lg font-semibold">{title}</h2>
      {link}
    </div>
    <div className="pt-1">{children}</div>
  </section>
);
