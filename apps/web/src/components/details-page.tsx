import Link from 'next/link';
import type { ReactNode } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { formatTime } from '@/lib/tasks';
import { cn } from '@/lib/utils';

/** The layout shared by the pages of a single task, project or area. */
export const DetailsPage = ({
  title,
  archiveButton,
  properties,
  children,
}: {
  title: ReactNode;
  archiveButton: ReactNode;
  properties: ReactNode;
  children: ReactNode;
}) => (
  <article className="flex flex-col gap-8">
    <div className="flex items-start justify-between gap-4">
      <h1 className="min-w-0 flex-1 text-4xl">{title}</h1>
      {archiveButton}
    </div>
    <dl className="grid grid-cols-[8rem_1fr] items-center gap-y-1 border-b pb-8 text-sm">
      {properties}
    </dl>
    {children}
  </article>
);

export const Property = ({
  name,
  className,
  children,
}: {
  name: string;
  className?: string;
  children: ReactNode;
}) => (
  <>
    <dt className="text-muted-foreground">{name}</dt>
    <dd className={cn('flex min-h-8 min-w-0 items-center', className)}>
      {children}
    </dd>
  </>
);

/**
 * When things happened to the item, leaving out what has not happened. Fainter
 * than the other properties, because they cannot be edited.
 */
export const Times = ({
  item,
}: {
  item: {
    createdAt: string;
    updatedAt: string;
    completedAt?: string | null;
    archivedAt: string | null;
  };
}) => (
  <>
    <Property name="Created" className="text-muted-foreground">
      {formatTime(item.createdAt)}
    </Property>
    <Property name="Updated" className="text-muted-foreground">
      {formatTime(item.updatedAt)}
    </Property>
    {item.completedAt && (
      <Property name="Completed" className="text-muted-foreground">
        {formatTime(item.completedAt)}
      </Property>
    )}
    {item.archivedAt && (
      <Property name="Archived" className="text-muted-foreground">
        {formatTime(item.archivedAt)}
      </Property>
    )}
  </>
);

/** A list of what belongs to the item. */
export const Section = ({
  title,
  createButton,
  children,
}: {
  title: string;
  createButton: ReactNode;
  children: ReactNode;
}) => (
  <section aria-label={title} className="flex flex-col gap-2">
    <div className="flex items-center justify-between gap-4">
      <h2 className="text-2xl font-semibold">{title}</h2>
      {createButton}
    </div>
    {children}
  </section>
);

export const NotFound = ({ item }: { item: 'task' | 'project' | 'area' }) => (
  <div className="flex flex-col items-start gap-3">
    <h1 className="text-4xl font-semibold">
      {`${item.charAt(0).toUpperCase()}${item.slice(1)} not found`}
    </h1>
    <Link href={`/${item}s`} className="underline underline-offset-4">
      {`Go to your ${item}s`}
    </Link>
  </div>
);

export const DetailsSkeleton = ({ label }: { label: string }) => (
  <div role="status" aria-label={label} className="space-y-4">
    <Skeleton className="h-9 w-80" />
    <Skeleton className="h-60 w-96" />
  </div>
);
