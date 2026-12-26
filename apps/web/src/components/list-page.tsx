import Link from 'next/link';
import type { ReactNode } from 'react';
import { Skeleton } from '@/components/ui/skeleton';

type Tab = { label: string; address: string; isCurrent: boolean };

/** The heading, + button and tabs shared by the list pages. */
export const ListPage = ({
  title,
  createButton,
  tabs,
  children,
}: {
  title: string;
  createButton: ReactNode;
  tabs: Tab[];
  children: ReactNode;
}) => (
  <div className="flex flex-col gap-6">
    <div className="flex items-center justify-between gap-4">
      <h1 className="text-2xl font-semibold">{title}</h1>
      {createButton}
    </div>
    <nav aria-label={`${title} lists`} className="flex gap-1 border-b">
      {tabs.map(({ label, address, isCurrent }) => (
        <Link
          key={address}
          href={address}
          aria-current={isCurrent ? 'page' : undefined}
          className="-mb-px border-b-2 border-transparent px-3 py-2 text-sm text-muted-foreground hover:text-foreground aria-[current=page]:border-foreground aria-[current=page]:text-foreground"
        >
          {label}
        </Link>
      ))}
    </nav>
    {children}
  </div>
);

/** Tabs for a list whose items are only active or archived. */
export const archiveTabs = (address: string, isArchived: boolean): Tab[] => [
  { label: 'Active', address, isCurrent: !isArchived },
  {
    label: 'Archived',
    address: `${address}?view=archived`,
    isCurrent: isArchived,
  },
];

export const ListSkeleton = ({ label }: { label: string }) => (
  <div role="status" aria-label={label} className="space-y-3">
    <Skeleton className="h-10" />
    <Skeleton className="h-10" />
    <Skeleton className="h-10" />
  </div>
);
