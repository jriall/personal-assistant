'use client';

import type { Book } from '@personal-assistant/api-client';
import {
  countMoreNext,
  divideDue,
  formatToday,
  greeting,
  listComingUp,
  listEventsComingUp,
  summariseDay,
  type ComingUpDay,
} from '@personal-assistant/shared';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { CalendarToday } from '@/components/calendar-today';
import { DueTasks } from '@/components/due-tasks';
import { CalendarDot } from '@/components/calendar-dot';
import { HomeSection } from '@/components/home-section';
import { ListSkeleton } from '@/components/list-page';
import { LoadError } from '@/components/load-error';
import { NotificationStack } from '@/components/notification-stack';
import { Weather } from '@/components/weather';
import { useCalendar } from '@/hooks/use-calendar';
import { useKeepFocus } from '@/hooks/use-keep-focus';
import { useToday } from '@/hooks/use-today';
import {
  getCurrentUser,
  listBirthdays,
  listBooks,
  listTasks,
  listTasksDoneToday,
  listTasksDueSoon,
} from '@/lib/api';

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
  const doneToday = useQuery({
    queryKey: ['tasks', 'done-today', today],
    queryFn: listTasksDoneToday,
  });
  const birthdays = useQuery({
    queryKey: ['birthdays', 'soonest'],
    // The soonest are first, and there are never this many in a week.
    queryFn: () => listBirthdays({ view: 'active', limit: 25, offset: 0 }),
  });
  const reading = useQuery({
    queryKey: ['books', 'latest-reading'],
    // Many can be marked as being read, so only the latest started.
    queryFn: () => listBooks({ view: 'reading', limit: 3, offset: 0 }),
  });
  // Not waited for, because Google can be slow.
  const calendar = useCalendar();
  const nextTotal = useTaskTotal('next');
  const inboxTotal = useTaskTotal('inbox');
  // A task that is done leaves the page.
  const container = useKeepFocus(dueSoon.data);
  const queries = [user, dueSoon, doneToday, birthdays, reading];

  // The time of day is the device's, which the server that first renders the
  // page does not know. Waiting for everything stops the page from moving as
  // it loads. Only the tasks say when they cannot be loaded.
  if (queries.some((query) => query.isPending)) {
    return <ListSkeleton label="Loading your day" />;
  }
  const { due, upcoming } = divideDue(dueSoon.data ?? [], today);
  const done = doneToday.data ?? [];
  const comingUp = listComingUp(
    upcoming,
    birthdays.data?.items ?? [],
    today,
    listEventsComingUp(calendar.data?.events ?? [], today),
  );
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
            {summariseDay(due, done.length, today)}
          </p>
        )}
        <Weather />
      </div>
      <div>
        <NotificationStack className="pb-7" />
        <div className="flex flex-col gap-x-14 gap-y-8 wide:flex-row">
          <div {...container} className="min-w-0 flex-5 outline-none">
            <CalendarToday className="pb-8" />
            {!dueSoon.data ? (
              <LoadError
                title="Could not load your tasks"
                queries={[dueSoon]}
              />
            ) : (
              due.length > 0 && (
                <HomeSection title="To do today">
                  <DueTasks tasks={due} />
                </HomeSection>
              )
            )}
            {dueSoon.data && due.length === 0 && done.length > 0 && (
              <HomeSection title="Done today">
                <DueTasks tasks={done} />
              </HomeSection>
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
          {(comingUp.length > 0 || !!reading.data?.total) && (
            <div className="flex min-w-0 flex-3 flex-col gap-8">
              {comingUp.length > 0 && <ComingUp days={comingUp} />}
              {!!reading.data?.total && <Reading {...reading.data} />}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const ComingUp = ({ days }: { days: ComingUpDay[] }) => (
  <HomeSection
    title="Coming up"
    link={<HomeLink href="/tasks?view=scheduled">All scheduled</HomeLink>}
  >
    <dl className="border-t">
      {days.map(({ date, label, birthdays, events, tasks }) => (
        <div key={date} className="flex gap-4 border-b py-2">
          <dt className="w-20 shrink-0 py-0.5 text-sm/6 text-muted-foreground pointer-coarse:py-2.5">
            {label}
          </dt>
          <dd className="flex min-w-0 flex-1 flex-col">
            {/* Not links, because their pages are only for changing them. */}
            {birthdays.map(({ id, text }) => (
              <span
                key={id}
                className="py-0.5 wrap-anywhere pointer-coarse:py-2.5"
              >
                <span aria-hidden>🎂 </span>
                {text}
              </span>
            ))}
            {events.map(({ id, text, isOwn }) => (
              <span
                key={id}
                className="flex gap-2 py-0.5 pointer-coarse:py-2.5"
              >
                <CalendarDot isOwn={isOwn} />
                <span className="min-w-0 wrap-anywhere">{text}</span>
              </span>
            ))}
            {tasks.map(({ id, title }) => (
              <Link
                key={id}
                href={`/tasks/${id}`}
                prefetch={false}
                className="py-0.5 wrap-anywhere underline-offset-4 hover:underline pointer-coarse:py-2.5"
              >
                {title}
              </Link>
            ))}
          </dd>
        </div>
      ))}
    </dl>
  </HomeSection>
);

const Reading = ({ items, total }: { items: Book[]; total: number }) => (
  <HomeSection
    title="Reading"
    link={
      total > items.length && (
        <HomeLink href="/books">{`All ${total}`}</HomeLink>
      )
    }
  >
    <ul className="border-t">
      {items.map(({ id, title, author }) => (
        <li key={id} className="border-b">
          <Link
            href={`/books/${id}`}
            prefetch={false}
            className="group flex flex-wrap items-center justify-between gap-x-4 py-2.5"
          >
            <span className="wrap-anywhere underline-offset-4 group-hover:underline">
              {title}
            </span>
            {author && (
              <span className="text-sm text-muted-foreground">{author}</span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  </HomeSection>
);

const HomeLink = ({ href, children }: { href: string; children: string }) => (
  <Link
    href={href}
    className="py-2 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline pointer-coarse:py-3"
  >
    {children}
  </Link>
);
