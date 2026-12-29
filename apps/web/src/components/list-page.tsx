import { ArchiveIcon, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { NotificationStack } from '@/components/notification-stack';
import { Skeleton } from '@/components/ui/skeleton';
import type { useListAddress } from '@/hooks/use-list-address';
import { cn } from '@/lib/utils';

type Tab = {
  label: string;
  address: string;
  isCurrent: boolean;
  icon?: LucideIcon;
  /** Starts the group of tabs on the right. */
  startsRight?: boolean;
};

/** The notifications, heading, + button, filters and tabs of a list page. */
export const ListPage = ({
  title,
  createButton,
  filters,
  tabs,
  children,
}: {
  title: string;
  createButton: ReactNode;
  filters?: ReactNode;
  tabs: Tab[];
  children: ReactNode;
}) => (
  <div className="flex flex-col gap-6">
    <NotificationStack />
    <div className="flex items-center justify-between gap-4">
      <h1 className="text-4xl font-semibold">{title}</h1>
      {createButton}
    </div>
    {filters && <div className="flex gap-4">{filters}</div>}
    <nav aria-label={`${title} lists`} className="flex gap-1 border-b">
      {tabs.map(({ label, address, isCurrent, icon: Icon, startsRight }) => (
        <Link
          key={address}
          href={address}
          aria-current={isCurrent ? 'page' : undefined}
          className={cn(
            '-mb-px inline-flex items-center gap-1.5 border-b-2 border-transparent px-3 py-2 text-sm text-muted-foreground hover:text-foreground aria-[current=page]:border-foreground aria-[current=page]:text-foreground',
            startsRight && 'ml-auto',
          )}
        >
          {Icon && <Icon aria-hidden className="size-4" />}
          {label}
        </Link>
      ))}
    </nav>
    {children}
  </div>
);

/** Tabs for a list whose items are only active or archived. */
export const archiveTabs = (
  address: ReturnType<typeof useListAddress>,
  isArchived: boolean,
): Tab[] => [
  {
    label: 'Active',
    address: address.withParam('view', null),
    isCurrent: !isArchived,
  },
  {
    label: 'Archived',
    address: address.withParam('view', 'archived'),
    isCurrent: isArchived,
    icon: ArchiveIcon,
    startsRight: true,
  },
];

export const ListSkeleton = ({ label }: { label: string }) => (
  <div role="status" aria-label={label} className="space-y-3">
    <Skeleton className="h-10" />
    <Skeleton className="h-10" />
    <Skeleton className="h-10" />
  </div>
);
