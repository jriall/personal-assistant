'use client';

import type { Habit, HabitResult } from '@personal-assistant/api-client';
import {
  countLabel,
  describePress,
  describeResult,
  describeTarget,
  formatAmount,
  formatMonth,
  formatShare,
  formatShort,
  formatStreak,
  formatToday,
  monthOf,
  RequestError,
  toDate,
  weekOf,
} from '@personal-assistant/shared';
import { format, getISODay } from 'date-fns';
import { PauseIcon, PlayIcon } from 'lucide-react';
import { useState } from 'react';
import { ArchiveButton } from '@/components/archive-button';
import { ColumnChart } from '@/components/column-chart';
import {
  DetailsPage,
  DetailsSkeleton,
  NotFound,
  TabTitle,
} from '@/components/details-page';
import { HabitDayButton } from '@/components/habit-day-button';
import { EditHabit } from '@/components/habit-form';
import { LoadError } from '@/components/load-error';
import { PeriodButton } from '@/components/period-button';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useArchiveOrRestoreHabit,
  usePauseHabit,
  useResumeHabit,
  useSetHabitDay,
} from '@/hooks/use-habit-mutations';
import { useDaysOfHabit, useHabit, useHabitResults } from '@/hooks/use-habits';
import { useKeepFocus } from '@/hooks/use-keep-focus';

export function HabitDetails({ id }: { id: string }) {
  const habit = useHabit(id);
  if (habit.data) return <Details key={id} habit={habit.data} />;
  // An address that is not an ID at all is a bad request.
  if (
    habit.error instanceof RequestError &&
    [400, 404].includes(habit.error.status)
  ) {
    return <NotFound item="habit" />;
  }
  return habit.error ? (
    <>
      <TabTitle item="habit" />
      <LoadError title="Could not load the habit" queries={[habit]} />
    </>
  ) : (
    <DetailsSkeleton item="habit" />
  );
}

const Details = ({ habit }: { habit: Habit }) => (
  <DetailsPage
    item="habit"
    name={habit.name}
    title={<span className="font-semibold wrap-anywhere">{habit.name}</span>}
    times={habit}
    hasLists
    actions={!habit.archivedAt && <HabitButtons habit={habit} />}
    archiveButton={
      <ArchiveButton
        name={habit.name}
        isArchived={habit.archivedAt !== null}
        change={useArchiveOrRestoreHabit(habit)}
      />
    }
  >
    <div className="-mt-4">
      <p className="text-lg">{describeTarget(habit)}</p>
      {habit.reason && (
        <p className="mt-1 max-w-[60ch] wrap-anywhere text-muted-foreground">
          {habit.reason}
        </p>
      )}
      {habit.pausedOn && !habit.archivedAt && (
        <p role="status" className="mt-3">
          {`Paused since ${formatToday(habit.pausedOn)}. ${habit.progress.streak > 0 ? 'Your streak is kept, and paused' : 'Paused'} time does not count.`}
        </p>
      )}
    </div>
    <Facts habit={habit} />
    <div className="grid gap-x-14 gap-y-10 wide:grid-cols-[minmax(0,1fr)_19.25rem]">
      <ResultsChart habit={habit} />
      <Month habit={habit} />
    </div>
  </DetailsPage>
);

function HabitButtons({ habit }: { habit: Habit }) {
  // Pause and Resume replace each other.
  const keepFocus = useKeepFocus(habit.pausedOn);
  return (
    <div {...keepFocus} className="flex flex-wrap gap-2 outline-none">
      {habit.pausedOn ? (
        <ResumeButton habit={habit} />
      ) : (
        <>
          <PressButton habit={habit} />
          <PauseButton habit={habit} />
        </>
      )}
      <EditHabit habit={habit} />
    </div>
  );
}

function PressButton({ habit }: { habit: Habit }) {
  const save = useSetHabitDay(habit);
  const { date, todayAmount, nextAmount } = habit.progress;
  return (
    <Button
      variant={nextAmount === 0 ? 'secondary' : 'default'}
      // Disabling it would lose keyboard focus.
      aria-disabled={save.isPending}
      onClick={() =>
        !save.isPending &&
        save.mutate({ date, amount: nextAmount, from: todayAmount })
      }
    >
      {describePress(habit)}
    </Button>
  );
}

function PauseButton({ habit }: { habit: Habit }) {
  const pause = usePauseHabit(habit);
  return (
    <Button
      variant="secondary"
      aria-disabled={pause.isPending}
      onClick={() => !pause.isPending && pause.mutate()}
    >
      <PauseIcon />
      Pause
    </Button>
  );
}

function ResumeButton({ habit }: { habit: Habit }) {
  const resume = useResumeHabit(habit);
  return (
    <Button
      aria-disabled={resume.isPending}
      onClick={() => !resume.isPending && resume.mutate()}
    >
      <PlayIcon />
      Resume
    </Button>
  );
}

function Facts({ habit }: { habit: Habit }) {
  const { streak, bestStreak, consistency, total } = habit.progress;
  const facts = {
    Streak: formatStreak(streak, habit),
    'Best streak': formatStreak(bestStreak, habit),
    'Consistency, last 12 weeks': formatShare(consistency),
    [habit.unit === null ? 'Times done' : 'In total']: formatAmount(
      total,
      habit.unit,
    ),
  };
  return (
    <dl className="grid grid-cols-2 gap-6 border-y py-6 sm:grid-cols-4">
      {Object.entries(facts).map(([name, value]) => (
        <div key={name}>
          <dt className="text-sm text-muted-foreground">{name}</dt>
          <dd className="mt-1 text-2xl font-semibold wrap-anywhere sm:text-3xl">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

const shortLabel = ({ period, startsOn }: HabitResult) =>
  period === 'month' ? format(toDate(startsOn), 'MMM') : formatShort(startsOn);

function ResultsChart({ habit }: { habit: Habit }) {
  const query = useHabitResults(habit.id);
  const results = query.data;
  const [first] = results ?? [];
  const last = results?.at(-1);
  if (!results || !first || !last) {
    return query.error ? (
      <LoadError title="Could not load the chart" queries={[query]} />
    ) : (
      <Skeleton className="h-60" />
    );
  }
  const { targetAmount, unit } = habit;
  // The tallest leaves a little space above it.
  const top =
    Math.max(targetAmount, ...results.map(({ amount }) => amount)) * 1.1;
  return (
    <ColumnChart
      title={
        results.length === 1
          ? 'So far'
          : `The last ${countLabel(results.length, last.period)}`
      }
      columns={results.map((result) => ({
        key: result.startsOn,
        height: result.amount / top,
        isStrong: result.amount >= result.target,
        ...describeResult(result, habit),
      }))}
      target={{
        height: targetAmount / top,
        label: formatAmount(targetAmount, unit),
      }}
      first={results.length > 1 ? shortLabel(first) : ''}
      last={last.period === 'day' ? 'Today' : `This ${last.period}`}
    />
  );
}

/** A month of days to fill in. */
function Month({ habit }: { habit: Habit }) {
  const [monthsAgo, setMonthsAgo] = useState(0);
  const dates = monthOf(habit.progress.date, monthsAgo);
  const [from = habit.progress.date] = dates;
  const query = useDaysOfHabit(habit.id, { from, to: dates.at(-1) ?? from });
  const { data } = query;
  return (
    <section aria-label="Days" className="w-full max-w-77">
      <div className="flex items-center justify-between">
        <PeriodButton
          to="previous"
          period="month"
          isDisabled={habit.startedOn >= from}
          onPress={() => setMonthsAgo(monthsAgo + 1)}
        />
        <h2 aria-live="polite" className="font-medium">
          {formatMonth(from)}
        </h2>
        <PeriodButton
          to="next"
          period="month"
          isDisabled={monthsAgo === 0}
          onPress={() => setMonthsAgo(monthsAgo - 1)}
        />
      </div>
      {query.error && !data ? (
        <LoadError title="Could not load the days" queries={[query]} />
      ) : (
        // Six weeks, so that nothing moves when the month changes.
        <div className="grid min-h-73 auto-rows-min grid-cols-7">
          {weekOf(from).map((date) => (
            <span
              key={date}
              aria-hidden
              className="text-center text-[0.8rem] leading-7 text-muted-foreground"
            >
              {format(toDate(date), 'EEEEE')}
            </span>
          ))}
          {data?.days.map((day, index) => (
            <span
              key={day.date}
              className="grid"
              style={
                index === 0
                  ? { gridColumnStart: getISODay(toDate(day.date)) }
                  : undefined
              }
            >
              <HabitDayButton
                habit={habit}
                day={day}
                results={data.results}
                label={format(toDate(day.date), 'd')}
                isReadOnly={habit.archivedAt !== null}
              />
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
