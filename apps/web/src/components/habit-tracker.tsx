'use client';

import type { Habit, HabitDays } from '@personal-assistant/api-client';
import {
  describeTarget,
  describeWeek,
  formatShare,
  formatShort,
  formatStreak,
  groupHabits,
  summariseHabits,
  toDate,
  weekOf,
} from '@personal-assistant/shared';
import { format } from 'date-fns';
import { ChevronLeftIcon, ChevronRightIcon, FlameIcon } from 'lucide-react';
import { useState } from 'react';
import { HabitButton } from '@/components/habit-button';
import { HabitDayButton } from '@/components/habit-day-button';
import { ListSkeleton } from '@/components/list-page';
import { LoadError } from '@/components/load-error';
import { Ship } from '@/components/ship';
import { Button } from '@/components/ui/button';
import { useHabitDays, useHabits } from '@/hooks/use-habits';
import { useKeepFocus } from '@/hooks/use-keep-focus';
import { useToday } from '@/hooks/use-today';
import { cn } from '@/lib/utils';

const rowGrid =
  'grid grid-cols-[2.75rem_minmax(0,1fr)_auto_auto] items-center gap-x-2 wide:grid-cols-[2.75rem_minmax(0,1fr)_19.25rem_10.5rem_6.5rem_6.25rem]';

/** Every active habit, with a week of days to fill in. */
export function HabitTracker() {
  const today = useToday();
  const [weeksAgo, setWeeksAgo] = useState(0);
  const dates = weekOf(today, -weeksAgo);
  const [from = today] = dates;
  const to = dates.at(-1) ?? today;
  const habits = useHabits('active');
  const days = useHabitDays({ from, to });
  // Resuming a habit moves it to another group.
  const container = useKeepFocus(habits.data);

  if ([habits, days].some(({ data, error }) => error && !data)) {
    return (
      <LoadError title="Could not load your habits" queries={[habits, days]} />
    );
  }
  if (!habits.data) return <ListSkeleton label="Loading habits" />;
  if (habits.data.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 py-6 text-lg text-muted-foreground">
        <Ship />
        <p>No habits yet.</p>
      </div>
    );
  }
  const isFirstWeek = habits.data.every(({ startedOn }) => startedOn >= from);
  return (
    <div {...container} className="animate-in outline-none fade-in-0">
      <p role="status" className="mb-4 text-lg sm:text-xl">
        {summariseHabits(habits.data)}
      </p>
      <div className="flex items-center gap-1">
        <WeekButton
          label="Previous week"
          isDisabled={isFirstWeek}
          onPress={() => setWeeksAgo(weeksAgo + 1)}
        />
        <h2 aria-live="polite" className="min-w-49 text-center font-medium">
          {`${weeksAgo === 0 ? 'This week, ' : ''}${formatShort(from)} to ${formatShort(to)}`}
        </h2>
        <WeekButton
          label="Next week"
          isDisabled={weeksAgo === 0}
          onPress={() => setWeeksAgo(weeksAgo - 1)}
        />
      </div>
      {/* Every value says what it is by itself to a screen reader. */}
      <div
        aria-hidden
        className={cn(rowGrid, 'min-h-11 text-sm font-medium max-wide:hidden')}
      >
        <span className="col-start-2">Habit</span>
        <span className="grid grid-cols-7">
          {dates.map((date) => (
            <span
              key={date}
              className={cn(
                'text-center leading-tight',
                date === today ? 'text-primary' : 'text-muted-foreground',
              )}
            >
              {format(toDate(date), 'EEE')}
              <br />
              {format(toDate(date), 'd')}
            </span>
          ))}
        </span>
        <span className="pl-4">Progress</span>
        <span>Streak</span>
        <span>Consistency</span>
      </div>
      {groupHabits(habits.data).map((group) => (
        <section key={group.title} aria-label={group.title}>
          <h3 className="border-b pt-5 pb-2 text-sm text-muted-foreground">
            {group.title}
          </h3>
          <ul>
            {group.habits.map((habit) => (
              <HabitRow
                key={habit.id}
                habit={habit}
                week={days.data?.find(({ habitId }) => habitId === habit.id)}
                dates={dates}
                isThisWeek={weeksAgo === 0}
              />
            ))}
          </ul>
        </section>
      ))}
      <p className="mt-4 max-w-[70ch] text-sm text-muted-foreground">
        Press any day to fill in something you forgot. Consistency is how much
        of each target you met over the last 12 weeks, so one missed day lowers
        it a little and never resets it. Time when a habit is paused does not
        count.
      </p>
    </div>
  );
}

const WeekButton = ({
  label,
  isDisabled,
  onPress,
}: {
  label: string;
  isDisabled: boolean;
  onPress: () => void;
}) => (
  <Button
    variant="ghost"
    className="size-11 aria-disabled:opacity-35"
    aria-label={label}
    title={label}
    // Disabling it would lose keyboard focus.
    aria-disabled={isDisabled}
    onClick={() => !isDisabled && onPress()}
  >
    {label === 'Next week' ? (
      <ChevronRightIcon className="size-5" />
    ) : (
      <ChevronLeftIcon className="size-5" />
    )}
  </Button>
);

function HabitRow({
  habit,
  week,
  dates,
  isThisWeek,
}: {
  habit: Habit;
  /** Undefined while it is loading. */
  week: HabitDays | undefined;
  dates: string[];
  isThisWeek: boolean;
}) {
  const { streak, consistency } = habit.progress;
  const progress = describeWeek(habit, week?.results ?? [], isThisWeek);
  return (
    <li className={cn(rowGrid, 'min-h-15 border-b max-wide:py-2')}>
      <HabitButton habit={habit} />
      <span className="min-w-0 leading-snug">
        <span className="block wrap-anywhere">{habit.name}</span>
        <span className="block text-sm text-muted-foreground">
          {describeTarget(habit)}
        </span>
      </span>
      <span className="grid grid-cols-7 max-wide:order-3 max-wide:col-span-full max-wide:max-w-md">
        {week?.days.map((day) => (
          <HabitDayButton
            key={day.date}
            habit={habit}
            day={day}
            results={week.results}
            letter={format(toDate(day.date), 'EEEEE')}
          />
        )) ??
          dates.map((date) => (
            <span key={date} className="min-h-13 wide:min-h-11" />
          ))}
      </span>
      <span className="text-sm max-wide:order-2 max-wide:col-span-3 max-wide:col-start-2 max-wide:pt-1 max-wide:pb-1.5 wide:pl-4">
        <span className="block">{progress.text}</span>
        <span
          aria-hidden
          className="mt-1 block h-1 overflow-hidden rounded-full bg-muted"
        >
          <span
            className="block h-full rounded-full bg-pill-green transition-[width] duration-200 ease-out"
            style={{ width: `${progress.share * 100}%` }}
          />
        </span>
      </span>
      <span
        className={cn(
          'flex items-center gap-1.5 text-sm whitespace-nowrap',
          streak === 0 && 'text-muted-foreground',
        )}
      >
        <FlameIcon role="img" aria-label="Streak" className="size-4" />
        {formatStreak(streak, habit)}
      </span>
      <span className="text-sm" title="Consistency">
        <span className="sr-only">Consistency </span>
        {formatShare(consistency)}
      </span>
    </li>
  );
}
