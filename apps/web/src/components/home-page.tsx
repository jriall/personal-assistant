'use client';

import {
  countDailyLeft,
  countMoreNext,
  divideDue,
  formatToday,
  greeting,
  listBirthdaysToday,
  listComingUp,
  listEventsComingUp,
  summariseDay,
} from '@personal-assistant/shared';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { BirthdayRow } from '@/components/birthday-row';
import { CalendarToday } from '@/components/calendar-today';
import { ComingUp } from '@/components/coming-up';
import { DueTasks } from '@/components/due-tasks';
import { HomeHabits } from '@/components/home-habits';
import { todayRow } from '@/components/home-row';
import { HomeSection } from '@/components/home-section';
import { ListSkeleton } from '@/components/list-page';
import { LoadError } from '@/components/load-error';
import { MorningBriefing } from '@/components/morning-briefing';
import { NotificationStack } from '@/components/notification-stack';
import { Ship } from '@/components/ship';
import { Weather } from '@/components/weather';
import { useCalendar } from '@/hooks/use-calendar';
import { useHabits } from '@/hooks/use-habits';
import { useKeepFocus } from '@/hooks/use-keep-focus';
import { useMorningBriefing } from '@/hooks/use-morning-briefing';
import { useToday } from '@/hooks/use-today';
import {
  getCurrentUser,
  listBirthdays,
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
    // The soonest are first, and there are never this many in three days.
    queryFn: () => listBirthdays({ view: 'active', limit: 25, offset: 0 }),
  });
  // Not waited for, because Google can be slow.
  const calendar = useCalendar();
  // Asked for here, so that one that is already written is there with the page.
  useMorningBriefing();
  const nextTotal = useTaskTotal('next');
  const inboxTotal = useTaskTotal('inbox');
  // A task that is done leaves the page.
  const container = useKeepFocus(dueSoon.data);
  const habits = useHabits('active');
  const queries = [user, dueSoon, doneToday, birthdays, habits];

  // The time of day is the device's, which the server that first renders the
  // page does not know. Waiting for everything stops the page from moving as
  // it loads. Only tasks and habits say when they cannot be loaded.
  if (queries.some((query) => query.isPending)) {
    return <ListSkeleton label="Loading your day" />;
  }
  const { due, upcoming } = divideDue(dueSoon.data ?? [], today);
  const done = doneToday.data ?? [];
  const running = habits.data?.filter(({ pausedOn }) => !pausedOn) ?? [];
  const birthdaysToday = listBirthdaysToday(birthdays.data?.items ?? [], today);
  const comingUp = listComingUp(
    upcoming,
    birthdays.data?.items ?? [],
    today,
    listEventsComingUp(calendar.data?.events ?? [], today),
  );
  const moreNext =
    dueSoon.data && nextTotal !== undefined ? countMoreNext(nextTotal, due) : 0;
  return (
    // On a wide screen, the ship is above what is coming up. Everything else is
    // in the other column, so nothing there moves down to make room for her.
    <div
      {...container}
      className="grid animate-in grid-cols-[minmax(0,1fr)] gap-x-14 outline-none fade-in-0 wide:grid-cols-[minmax(0,5fr)_minmax(0,3fr)] wide:grid-rows-[auto_1fr]"
    >
      {/* Her edges are the colour of the page, so the top goes into the space
          above her. */}
      <div className="leaving relative -mt-6 mb-1 w-78 max-w-[80vw] justify-self-center overflow-clip sm:-mt-8 wide:col-start-2 wide:-mt-6 wide:mb-2 wide:w-102 wide:max-w-full">
        <Ship className="w-full max-wide:lag" />
        {/* Her own faded edge is hidden once she moves. Without this, the cut
            would show as a line. */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[35%] bg-linear-to-t from-background opacity-0 max-wide:lag-edge" />
      </div>
      <div className="wide:col-start-1 wide:row-span-2 wide:row-start-1">
        <div className="flex flex-col gap-2 pb-7">
          <p className="text-sm text-muted-foreground sm:text-base">
            {formatToday(today)}
          </p>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            {greeting(user.data?.name)}
          </h1>
          <div className="empty:hidden">
            {dueSoon.data && (
              <p role="status" className="text-lg sm:text-xl">
                {summariseDay(
                  due,
                  done.length,
                  today,
                  habits.data ? countDailyLeft(running) : null,
                )}
              </p>
            )}
            <MorningBriefing />
          </div>
          <Weather />
        </div>
        <NotificationStack className="pb-7" />
        <HomeSection title="Today">
          {/* Its border is under the title, whatever comes first. */}
          <div className="border-t empty:hidden">
            {birthdaysToday.length > 0 && (
              <ul aria-label="Birthdays">
                {birthdaysToday.map((birthday) => (
                  <li key={birthday.id} className={todayRow}>
                    <BirthdayRow birthday={birthday} />
                  </li>
                ))}
              </ul>
            )}
            <CalendarToday />
            {due.length > 0 && <DueTasks label="To do" tasks={due} />}
            {dueSoon.data && due.length === 0 && done.length > 0 && (
              <DueTasks label="Done today" tasks={done} />
            )}
          </div>
          {!dueSoon.data && (
            <LoadError title="Could not load your tasks" queries={[dueSoon]} />
          )}
          {(moreNext > 0 || !!inboxTotal) && (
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
          )}
          {!habits.data && (
            <div className="pt-4">
              <LoadError
                title="Could not load your habits"
                queries={[habits]}
              />
            </div>
          )}
          {running.length > 0 && (
            <div className="pt-4">
              <HomeSection
                title="Habits"
                link={<HomeLink href="/habits">All habits</HomeLink>}
                isNested
              >
                <HomeHabits habits={running} />
              </HomeSection>
            </div>
          )}
        </HomeSection>
      </div>
      {comingUp.length > 0 && (
        <div className="pt-8 wide:col-start-2 wide:pt-0">
          <HomeSection
            title="Coming up"
            link={
              <HomeLink href="/tasks?view=scheduled">All scheduled</HomeLink>
            }
          >
            <ComingUp days={comingUp} />
          </HomeSection>
        </div>
      )}
    </div>
  );
}

const HomeLink = ({ href, children }: { href: string; children: string }) => (
  <Link
    href={href}
    className="py-2 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline pointer-coarse:py-3"
  >
    {children}
  </Link>
);
