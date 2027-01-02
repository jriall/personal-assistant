import { fromDatabaseDate } from '../dates/database-date.js';
import {
  newestTarget,
  pausedOn,
  toTargets,
  type HabitRow,
} from './habit-row.js';
import {
  WEEKS_DEFAULT,
  type HabitConsistency,
  type HabitDay,
  type HabitDays,
  type HabitProgress,
  type HabitResult,
  type HabitSpan,
  type HabitsHistory,
} from './habit-results.dto.js';
import type { Habit } from './habit.dto.js';
import { AMOUNT_MAX } from './is-amount.js';
import { addDays, countDays, periodOf } from './period.js';
import {
  average,
  findConsistency,
  findResults,
  findStreaks,
  isPausedIn,
  shareOf,
  totalOf,
  type HabitHistory,
  type Result,
} from './results.js';

/** How many results the chart of one habit shows. */
const CHART_LENGTH = { day: 28, week: 12, month: 12 };

const toHistory = (row: HabitRow): HabitHistory => ({
  targets: toTargets(row),
  pauses: row.pauses.map(({ startsOn, resumedOn }) => ({
    startsOn: fromDatabaseDate(startsOn),
    resumedOn: resumedOn && fromDatabaseDate(resumedOn),
  })),
  amounts: new Map(
    row.days.map(({ date, amount }) => [
      fromDatabaseDate(date),
      amount.toNumber(),
    ]),
  ),
});

const toResult = (result: Result): HabitResult => ({
  ...result,
  share: shareOf(result),
});

/** The first day of this many weeks up to today. */
const weeksBefore = (today: string, weeks: number) =>
  addDays(today, 1 - weeks * 7);

export function toHabit(row: HabitRow, today: string): Habit {
  const target = newestTarget(row);
  const [first = target] = toTargets(row);
  return {
    id: row.id,
    name: row.name,
    reason: row.reason,
    unit: row.unit,
    step: row.step.toNumber(),
    targetAmount: target.amount,
    targetPeriod: target.period,
    startedOn: first.startsOn,
    pausedOn: pausedOn(row),
    progress: toProgress(row, today),
    archivedAt: row.archivedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/**
 * What pressing a day sets it to. Undoes one that is finished: a daily habit
 * whose target was met, or another that is only done once a day. An amount in a
 * week or month is never finished for the day, so it only adds.
 */
function nextAmount(
  row: HabitRow,
  amount: number,
  dailyTarget: number | null,
): number {
  const isFinished =
    dailyTarget === null
      ? row.unit === null && amount > 0
      : amount >= dailyTarget;
  if (isFinished) return 0;
  const next = Math.round((amount + row.step.toNumber()) * 100) / 100;
  return Math.min(AMOUNT_MAX, next);
}

function toProgress(row: HabitRow, today: string): HabitProgress {
  const history = toHistory(row);
  const results = findResults(history, today);
  const [current] = results;
  if (!current) throw new Error('A habit has no current period');
  const { period, amount, target } = current;
  const todayAmount = history.amounts.get(today) ?? 0;
  const daysLeft = countDays(today, current.endsOn);
  const isOncePerDay = row.unit === null && period !== 'day';
  return {
    date: today,
    todayAmount,
    nextAmount: nextAmount(row, todayAmount, period === 'day' ? target : null),
    current: toResult(current),
    daysLeft,
    isNeededToday:
      isOncePerDay &&
      !isPausedIn(history, { startsOn: today, endsOn: today }) &&
      current.state !== 'met' &&
      todayAmount === 0 &&
      target - amount >= daysLeft,
    ...findStreaks(results),
    consistency: findConsistency(
      results,
      weeksBefore(today, WEEKS_DEFAULT),
      today,
    ),
    total: totalOf(history),
  };
}

export function toHabitDays(
  row: HabitRow,
  today: string,
  from: string,
  to: string,
): HabitDays {
  const history = toHistory(row);
  const results = findResults(history, today)
    .filter(({ startsOn, endsOn }) => startsOn <= to && endsOn >= from)
    .reverse();
  const startedOn = history.targets[0]?.startsOn ?? today;
  const days: HabitDay[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const amount = history.amounts.get(date) ?? 0;
    const daily = results.find(
      ({ period, startsOn }) => period === 'day' && startsOn === date,
    );
    days.push({
      date,
      amount,
      share: daily ? shareOf(daily) : amount > 0 ? 1 : 0,
      nextAmount: nextAmount(row, amount, daily?.target ?? null),
      isPaused: isPausedIn(history, { startsOn: date, endsOn: date }),
      canRecord: date >= startedOn && date <= today,
    });
  }
  return { habitId: row.id, days, results: results.map(toResult) };
}

export function toChart(row: HabitRow, today: string): HabitResult[] {
  const { period } = newestTarget(row);
  return findResults(toHistory(row), today)
    .filter((result) => result.period === period)
    .slice(0, CHART_LENGTH[period])
    .reverse()
    .map(toResult);
}

/** How consistent all of the habits were, and each one of them. */
export function toHabitsHistory(
  rows: HabitRow[],
  today: string,
  weeks: number,
): HabitsHistory {
  const habits = rows.map((row) => {
    const history = toHistory(row);
    const { period } = newestTarget(row);
    return { row, history, period, results: findResults(history, today) };
  });
  const from = weeksBefore(today, weeks);
  const averageIn = (included: typeof habits, first: string, last: string) =>
    average(
      included.map(({ results }) => findConsistency(results, first, last)),
    );
  const thisWeek = periodOf('week', today).startsOn;
  // Most weeks have no month that starts in them.
  const notMonthly = habits.filter(({ period }) => period !== 'month');
  return {
    consistency: averageIn(habits, from, today),
    previousConsistency: averageIn(
      habits,
      weeksBefore(addDays(from, -1), weeks),
      addDays(from, -1),
    ),
    weeks: Array.from({ length: weeks }, (_, index) => {
      const startsOn = addDays(thisWeek, (index - weeks) * 7);
      return {
        startsOn,
        consistency: averageIn(notMonthly, startsOn, addDays(startsOn, 6)),
      };
    }),
    habits: habits.map(
      ({ row, history, period, results }): HabitConsistency => ({
        habitId: row.id,
        consistency: findConsistency(results, from, today),
        spans: toSpans(
          history,
          results,
          today,
          period === 'month' ? 'month' : 'week',
          period === 'month' ? Math.round((weeks * 12) / 52) : weeks,
        ),
      }),
    ),
  };
}

function toSpans(
  history: HabitHistory,
  results: Result[],
  today: string,
  period: 'week' | 'month',
  count: number,
): HabitSpan[] {
  const spans: HabitSpan[] = [];
  let span = periodOf(period, today);
  for (let index = 0; index < Math.max(count, 1); index++) {
    const { startsOn, endsOn } = span;
    const open = results.find(
      (result) => result.state === 'open' && result.startsOn >= startsOn,
    );
    spans.push({
      startsOn,
      endsOn,
      share:
        findConsistency(results, startsOn, endsOn) ??
        (open && index === 0 && !isPausedIn(history, open)
          ? shareOf(open)
          : null),
      isCurrent: index === 0,
      isPaused: isPausedIn(history, span),
    });
    span = periodOf(period, addDays(startsOn, -1));
  }
  return spans.reverse();
}
