'use client';

import {
  countMoreNext,
  divideDue,
  formatToday,
  greeting,
  summariseDue,
} from '@personal-assistant/shared';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { DueTasks } from '@/components/due-tasks';
import { ListSkeleton } from '@/components/list-page';
import { LoadError } from '@/components/load-error';
import { NotificationStack } from '@/components/notification-stack';
import { useKeepFocus } from '@/hooks/use-keep-focus';
import { useToday } from '@/hooks/use-today';
import { getCurrentUser, listTasks, listTasksDueSoon } from '@/lib/api';

/** How many tasks a view has. */
const useTaskTotal = (view: 'next' | 'inbox') =>
  useQuery({
    queryKey: ['tasks', 'total', view],
    queryFn: async () => (await listTasks({ view, limit: 1, offset: 0 })).total,
  }).data;

/** Where the site opens: what needs attention today. */
export function HomePage() {
  const today = useToday();
  const user = useQuery({
    queryKey: ['current-user'],
    queryFn: getCurrentUser,
  });
  const dueSoon = useQuery({
    queryKey: ['tasks', 'due-soon'],
    // All of them, because they are divided here and are never many.
    queryFn: listTasksDueSoon,
  });
  const nextTotal = useTaskTotal('next');
  const inboxTotal = useTaskTotal('inbox');
  // A task that is done leaves the page.
  const container = useKeepFocus(dueSoon.data);

  // The time of day is the device's, which the server that first renders the
  // page does not know. A name that cannot be loaded is left out.
  if (user.isPending || dueSoon.isPending) {
    return <ListSkeleton label="Loading your day" />;
  }
  const { due } = divideDue(dueSoon.data ?? [], today);
  const moreNext =
    dueSoon.data && nextTotal !== undefined ? countMoreNext(nextTotal, due) : 0;
  return (
    <div className="flex animate-in flex-col gap-7 fade-in-0">
      <div className="flex flex-col gap-2">
        <p className="text-sm text-muted-foreground sm:text-base">
          {formatToday(today)}
        </p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          {greeting(user.data?.name)}
        </h1>
        {dueSoon.data && (
          <p role="status" className="text-lg sm:text-xl">
            {summariseDue(due, today)}
          </p>
        )}
      </div>
      <div>
        <NotificationStack className="pb-7" />
        <div {...container} className="outline-none">
          {!dueSoon.data ? (
            <LoadError title="Could not load your tasks" queries={[dueSoon]} />
          ) : (
            due.length > 0 && (
              <HomeSection title="To do today">
                <DueTasks tasks={due} />
              </HomeSection>
            )
          )}
          <div className="flex flex-wrap gap-x-6 pt-1">
            {moreNext > 0 && (
              <HomeLink href="/tasks?view=next">
                {`${moreNext} more to do next`}
              </HomeLink>
            )}
            {!!inboxTotal && (
              <HomeLink href="/tasks?view=inbox">
                {`${inboxTotal} in the inbox to sort`}
              </HomeLink>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

const HomeSection = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) => (
  <section aria-label={title}>
    <h2 className="flex min-h-9 items-center text-lg font-semibold">{title}</h2>
    <div className="pt-1">{children}</div>
  </section>
);

const HomeLink = ({ href, children }: { href: string; children: string }) => (
  <Link
    href={href}
    className="py-2 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline pointer-coarse:py-3"
  >
    {children}
  </Link>
);
