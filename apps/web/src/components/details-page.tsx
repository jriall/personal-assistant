import type {
  Cover as ItemCover,
  CoverItemType,
} from '@personal-assistant/api-client';
import { EMPTY, formatTime } from '@personal-assistant/shared';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { AddCoverButton, Cover } from '@/components/cover';
import { InSection } from '@/components/create-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useCoverEditor } from '@/hooks/use-cover-editor';
import { cn } from '@/lib/utils';

type Item =
  | 'task'
  | 'recurring task'
  | 'project'
  | 'area'
  | 'book'
  | 'note'
  | 'birthday'
  | 'habit';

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

type CoverOwner = {
  kind: CoverItemType;
  item: { id: string; cover: ItemCover | null };
};

type HeadingProps = {
  title: ReactNode;
  /** Other buttons, which are below the title on a phone. */
  actions?: ReactNode;
  archiveButton?: ReactNode;
};

const Heading = ({
  title,
  actions,
  addCoverButton,
  archiveButton,
}: HeadingProps & { addCoverButton?: ReactNode }) => (
  <div className="flex items-start gap-x-2 gap-y-4 max-sm:flex-wrap">
    <h1 className="min-w-0 flex-1 text-3xl sm:mr-2 sm:text-4xl">{title}</h1>
    {actions && (
      <div className="max-sm:order-last max-sm:w-full">{actions}</div>
    )}
    {addCoverButton}
    {archiveButton}
  </div>
);

function HeadingWithCover({
  cover: { kind, item },
  ...heading
}: HeadingProps & { cover: CoverOwner }) {
  const editor = useCoverEditor(kind, item);
  return (
    <>
      <Cover editor={editor} />
      <Heading
        {...heading}
        addCoverButton={<AddCoverButton editor={editor} />}
      />
    </>
  );
}

/**
 * The layout shared by the pages of a single item, such as a task. On a wide
 * screen the properties are beside the text, or in a line above the lists of an
 * item that has them, because tables need the whole width.
 */
export const DetailsPage = ({
  item,
  name,
  header,
  cover,
  title,
  actions,
  archiveButton,
  properties,
  times,
  hasLists = false,
  children,
}: Partial<HeadingProps> & {
  item: Item;
  name: string;
  /** Instead of the cover, title and buttons, for a page with its own. */
  header?: ReactNode;
  /** What its cover belongs to, if it can have one. */
  cover?: CoverOwner;
  /** Leave out if there are none. */
  properties?: ReactNode;
  times: ItemTimes;
  hasLists?: boolean;
  /** Leave out if the item is only properties. */
  children?: ReactNode;
}) => {
  const heading = { title, actions, archiveButton };
  return (
    <article className="isolate flex animate-in flex-col gap-8 fade-in-0">
      <TabTitle item={item} name={name} />
      {header ??
        (cover ? (
          <HeadingWithCover key={cover.item.id} cover={cover} {...heading} />
        ) : (
          <Heading {...heading} />
        ))}
      <div
        className={cn(
          'flex flex-col gap-8',
          children &&
            !hasLists &&
            'wide:grid wide:grid-cols-[minmax(0,42rem)_21rem] wide:items-start wide:justify-between wide:gap-12',
        )}
      >
        {properties && (
          <dl
            className={cn(
              'grid grid-cols-[6.5rem_1fr] items-center gap-y-1 text-sm sm:pointer-coarse:gap-y-3 sm:grid-cols-[8rem_1fr]',
              // The line above the times is enough when nothing is in between.
              children && 'border-b pb-8',
              children &&
                (hasLists
                  ? // Each name is above its value.
                    'wide:flex wide:items-start wide:gap-12 wide:pb-6 wide:*:block wide:*:min-w-0'
                  : 'wide:order-last wide:grid-cols-[6rem_1fr] wide:rounded-lg wide:border wide:bg-card wide:px-5 wide:py-4'),
            )}
          >
            {properties}
          </dl>
        )}
        {children && (
          <div
            className={cn(
              'flex min-w-0 flex-col',
              hasLists ? 'gap-10' : 'gap-8',
            )}
          >
            {children}
          </div>
        )}
      </div>
      <Times item={times} />
    </article>
  );
};

export const Property = ({
  name,
  children,
}: {
  name: string;
  children: ReactNode;
}) => (
  <div className="col-span-full grid grid-cols-subgrid items-center">
    <dt className="text-muted-foreground">{name}</dt>
    <dd
      className={cn(
        'flex min-h-8 min-w-0 items-center',
        // Rows are closer together on a phone, so what is tapped is less high.
        'max-sm:pointer-coarse:[&_:is(a,button)]:-my-0.5 max-sm:pointer-coarse:[&_:is(a,button)]:py-2',
        children === EMPTY && 'text-muted-foreground',
      )}
    >
      {children}
    </dd>
  </div>
);

type ItemTimes = {
  createdAt: string;
  updatedAt: string;
  completedAt?: string | null;
  archivedAt: string | null;
};

/** When things happened to the item, leaving out what has not happened. */
const Times = ({
  item: { createdAt, updatedAt, completedAt, archivedAt },
}: {
  item: ItemTimes;
}) => (
  <dl className="flex flex-wrap gap-x-6 gap-y-1 border-t pt-4 text-sm text-muted-foreground">
    {Object.entries({
      Created: createdAt,
      Updated: updatedAt,
      Completed: completedAt,
      Archived: archivedAt,
    }).map(
      ([name, time]) =>
        time && (
          <div key={name} className="flex gap-1.5">
            <dt>{name}</dt>
            <dd>{formatTime(time)}</dd>
          </div>
        ),
    )}
  </dl>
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
      <InSection value>{createButton}</InSection>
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
