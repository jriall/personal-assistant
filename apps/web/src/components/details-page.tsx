import { formatTime } from '@personal-assistant/shared';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

type Item = 'task' | 'recurring task' | 'project' | 'area' | 'book' | 'note';

const capitalise = (item: Item) =>
  `${item.charAt(0).toUpperCase()}${item.slice(1)}`;

const listOf = (item: Item) =>
  item === 'recurring task' ? '/tasks?view=recurring' : `/${item}s`;

/**
 * The title of the browser tab. Rendered rather than set as Next.js metadata,
 * so that it changes when the item is renamed.
 */
export const TabTitle = ({ item, name }: { item: Item; name?: string }) => (
  <title>{name ? `${capitalise(item)} - ${name}` : capitalise(item)}</title>
);

/** The layout shared by the pages of a single item, such as a task. */
export const DetailsPage = ({
  item,
  name,
  title,
  archiveButton,
  properties,
  children,
}: {
  item: Item;
  name: string;
  title: ReactNode;
  archiveButton: ReactNode;
  properties: ReactNode;
  children: ReactNode;
}) => (
  <article className="flex flex-col gap-8">
    <TabTitle item={item} name={name} />
    <div className="flex flex-col items-start justify-between gap-4 sm:flex-row">
      <h1 className="w-full min-w-0 text-3xl sm:w-auto sm:flex-1 sm:text-4xl">
        {title}
      </h1>
      {archiveButton}
    </div>
    <dl className="grid grid-cols-[6.5rem_1fr] items-center gap-y-1 border-b pb-8 text-sm sm:grid-cols-[8rem_1fr]">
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

/** A part of the page with a heading, such as a list of what is in the item. */
export const Section = ({
  title,
  createButton,
  children,
}: {
  title: string;
  createButton?: ReactNode;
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

export const NotFound = ({ item }: { item: Item }) => (
  <div className="flex flex-col items-start gap-3">
    <TabTitle item={item} />
    <h1 className="text-3xl sm:text-4xl font-semibold">
      {`${capitalise(item)} not found`}
    </h1>
    <Link href={listOf(item)} className="underline underline-offset-4">
      {`Go to your ${item}s`}
    </Link>
  </div>
);

export const DetailsSkeleton = ({ item }: { item: Item }) => (
  <div role="status" aria-label={`Loading ${item}`} className="space-y-4">
    <TabTitle item={item} />
    <Skeleton className="h-9 w-80 max-w-full" />
    <Skeleton className="h-60 w-96 max-w-full" />
  </div>
);
