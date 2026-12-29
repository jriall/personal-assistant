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

/** Lays out the filters of a list, two to a line on a phone. */
export const filterRow = 'grid grid-cols-2 gap-2 sm:flex sm:flex-wrap';

/** Scrolls the tabs, and not the page, so that the current one is in view. */
function showTab(tab: HTMLElement | null) {
  const tabs = tab?.parentElement;
  if (!tabs) return;
  const { left, right } = tab.getBoundingClientRect();
  const visible = tabs.getBoundingClientRect();
  if (left < visible.left) tabs.scrollLeft -= visible.left - left;
  if (right > visible.right) tabs.scrollLeft += right - visible.right;
}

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
    <div className="flex flex-wrap items-center gap-4">
      <h1 className="mr-auto text-3xl font-semibold sm:text-4xl">{title}</h1>
      {/* On a line of their own where they do not fit beside the title. */}
      {filters && (
        <div className={cn(filterRow, 'max-wide:order-1 max-wide:w-full')}>
          {filters}
        </div>
      )}
      {createButton}
    </div>
    <nav
      aria-label={`${title} lists`}
      // Scrolls sideways where the tabs do not fit.
      className="flex gap-1 overflow-x-auto border-b [scrollbar-width:none] wide:overflow-visible"
    >
      {tabs.map(({ label, address, isCurrent, icon: Icon, startsRight }) => (
        <Link
          key={address}
          href={address}
          ref={isCurrent ? showTab : undefined}
          aria-current={isCurrent ? 'page' : undefined}
          className={cn(
            'inline-flex shrink-0 items-center gap-1.5 border-b-2 border-transparent px-3 py-2 text-sm whitespace-nowrap pointer-coarse:py-3 text-muted-foreground hover:text-foreground aria-[current=page]:border-foreground aria-[current=page]:text-foreground wide:-mb-px',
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
