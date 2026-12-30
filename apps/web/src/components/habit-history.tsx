'use client';

import type {
  Habit,
  HabitConsistency,
  HabitSpan,
} from '@personal-assistant/api-client';
import {
  describeConsistency,
  describeSpan,
  describeTarget,
  EMPTY,
  formatShare,
  formatShort,
  formatStreak,
  historyRanges,
  levelLabels,
  levelOf,
} from '@personal-assistant/shared';
import Link from 'next/link';
import { useState } from 'react';
import { ColumnChart } from '@/components/column-chart';
import { levelColors } from '@/components/habit-day-button';
import { ListSkeleton } from '@/components/list-page';
import { LoadError } from '@/components/load-error';
import { Segmented } from '@/components/segmented';
import { Ship } from '@/components/ship';
import { useHabits, useHabitsHistory } from '@/hooks/use-habits';
import { cn } from '@/lib/utils';

const rowGrid =
  'grid grid-cols-3 items-center gap-x-5 wide:grid-cols-[14rem_minmax(0,1fr)_6.25rem_6.5rem_6.5rem]';

const ticks = [0, 0.5, 1].map((height) => ({
  height,
  label: formatShare(height),
}));

/** How consistent every active habit has been, together and one by one. */
export function HabitHistory() {
  const [weeks, setWeeks] = useState(12);
  const habits = useHabits('active');
  const history = useHabitsHistory(weeks);
  const { data } = history;

  if (!habits.data || !data) {
    return habits.error || history.error ? (
      <LoadError
        title="Could not load your history"
        queries={[habits, history]}
      />
    ) : (
      <ListSkeleton label="Loading your history" />
    );
  }
  if (habits.data.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 py-6 text-lg text-muted-foreground">
        <Ship />
        <p>No habits yet.</p>
      </div>
    );
  }
  // What is shown is still the last range while another is loading.
  const range = historyRanges.find(({ value }) => value === data.weeks.length);
  const [first] = data.weeks;
  return (
    <div
      className={cn(
        'flex animate-in flex-col gap-9 transition-opacity fade-in-0',
        history.isPlaceholderData && 'opacity-60',
      )}
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <p role="status">
          {data.consistency !== null && (
            <span className="block text-5xl font-semibold tracking-tight">
              {formatShare(data.consistency)}
            </span>
          )}
          <span className="mt-2 block text-lg sm:text-xl">
            {describeConsistency(data, range?.name ?? '')}
          </span>
        </p>
        <Segmented
          label="How far back"
          value={weeks}
          options={historyRanges}
          onChange={setWeeks}
        />
      </div>
      {first && data.weeks.some(({ consistency }) => consistency !== null) && (
        <ColumnChart
          title="Daily and weekly habits, week by week"
          columns={data.weeks.map(({ startsOn, consistency }) => ({
            key: startsOn,
            height: consistency,
            isStrong: true,
            value: consistency === null ? EMPTY : formatShare(consistency),
            label: `Week of ${formatShort(startsOn)}`,
          }))}
          ticks={ticks}
          first={`Week of ${formatShort(first.startsOn)}`}
          last="Last week"
        />
      )}
      <section aria-label="Each habit">
        {/* Every value says what it is by itself to a screen reader. */}
        <div
          aria-hidden
          className={cn(
            rowGrid,
            'min-h-11 border-b text-sm font-medium max-wide:hidden',
          )}
        >
          <span>Habit</span>
          <span>Weeks, or months for monthly habits</span>
          <span>Consistency</span>
          <span>Streak now</span>
          <span>Best streak</span>
        </div>
        <ul className="max-wide:border-t">
          {habits.data.map((habit) => (
            <HabitRow
              key={habit.id}
              habit={habit}
              result={data.habits.find(({ habitId }) => habitId === habit.id)}
            />
          ))}
        </ul>
        <Legend />
      </section>
    </div>
  );
}

const HabitRow = ({
  habit,
  result,
}: {
  habit: Habit;
  /** Missing for a habit that was only just added. */
  result: HabitConsistency | undefined;
}) => (
  <li
    className={cn(rowGrid, 'min-h-15 gap-y-2 border-b text-sm max-wide:py-3')}
  >
    <span className="leading-snug max-wide:col-span-full">
      <Link
        href={`/habits/${habit.id}`}
        // One for every row would be a lot of requests.
        prefetch={false}
        className="block rounded-sm text-base leading-snug wrap-anywhere underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:pt-3 pointer-coarse:pb-2.5"
      >
        {habit.name}
      </Link>
      <span className="block text-muted-foreground">
        {describeTarget(habit)}
      </span>
    </span>
    <ol
      aria-label="Results"
      className={cn(
        'flex max-wide:col-span-full',
        // There is no room for more between the weeks of a year.
        (result?.spans.length ?? 0) > 26 ? 'gap-px' : 'gap-0.5',
      )}
    >
      {result?.spans.map((span) => (
        <Span key={span.startsOn} span={span} habit={habit} />
      ))}
    </ol>
    <Fact name="Consistency">{formatShare(result?.consistency ?? null)}</Fact>
    <Fact name="Streak now">{formatStreak(habit.progress.streak, habit)}</Fact>
    <Fact name="Best streak">
      {formatStreak(habit.progress.bestStreak, habit)}
    </Fact>
  </li>
);

const Fact = ({ name, children }: { name: string; children: string }) => (
  <span>
    <span className="block text-muted-foreground wide:sr-only">{name} </span>
    {children}
  </span>
);

const openEdge = 'border border-dashed border-muted-foreground';
const pausedEdge = 'border border-input';

function Span({ span, habit }: { span: HabitSpan; habit: Habit }) {
  const { share, isCurrent, isPaused } = span;
  const label = describeSpan(span, habit);
  return (
    <li
      title={label}
      className={cn(
        'h-6 min-w-0 flex-1 rounded-sm',
        share !== null
          ? levelColors[levelOf(share)]
          : isPaused
            ? pausedEdge
            : // Before it started, for example.
              'border-b',
        share !== null &&
          isCurrent &&
          // A week of days is never over early, even if all so far were met.
          (share < 1 || habit.targetPeriod === 'day') &&
          openEdge,
        // Otherwise the edge cannot be seen on the lightest green.
        share !== null && share >= 0.8 && 'border-background',
      )}
    >
      <span className="sr-only">{label}</span>
    </li>
  );
}

const Legend = () => (
  <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
    <span>How much of the target was met:</span>
    {levelLabels.map((label, level) => (
      <LegendItem key={label} label={label} className={levelColors[level]} />
    ))}
    <LegendItem label="Not over yet" className={openEdge} />
    <LegendItem label="Paused" className={pausedEdge} />
  </div>
);

const LegendItem = ({
  label,
  className,
}: {
  label: string;
  className?: string;
}) => (
  <span className="inline-flex items-center gap-1.5">
    <span aria-hidden className={cn('size-4 rounded-sm', className)} />
    {label}
  </span>
);
