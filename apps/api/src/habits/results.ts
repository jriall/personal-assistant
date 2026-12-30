import type { HabitPeriod } from '../generated/prisma/enums.js';
import { addDays, countDays, periodOf, type Span } from './period.js';
import type { Target } from './target.js';

// Nothing here is stored, so filling in an earlier day corrects every result.
// Today's date is always given, so that results never depend on the clock.

/** Everything that the results of a habit are worked out from. */
export interface HabitHistory {
  /** In the order that they applied, starting with the habit itself. */
  targets: Target[];
  /** Days that do not count. `resumedOn` is the first that does again. */
  pauses: { startsOn: string; resumedOn: string | null }[];
  /** How much was done on each date. */
  amounts: ReadonlyMap<string, number>;
}

/**
 * How a day, week or month went. It is open until it ends, unless its target is
 * met. One that is skipped has nothing to say about the habit, because only
 * part of it could count.
 */
export type ResultState = 'met' | 'missed' | 'skipped' | 'open';

export interface Result extends Span {
  period: HabitPeriod;
  amount: number;
  target: number;
  state: ResultState;
}

/** Avoids the errors of adding fractions. The database keeps 2 decimals too. */
const round = (amount: number) => Math.round(amount * 100) / 100;

export function amountIn(
  amounts: HabitHistory['amounts'],
  from: string,
  to: string,
): number {
  let total = 0;
  for (let date = from; date <= to; date = addDays(date, 1)) {
    total += amounts.get(date) ?? 0;
  }
  return round(total);
}

export const totalOf = ({ amounts }: HabitHistory) =>
  round([...amounts.values()].reduce((total, amount) => total + amount, 0));

/** One that ended on the day it started has no days. */
export const isPausedIn = (
  { pauses }: Pick<HabitHistory, 'pauses'>,
  { startsOn, endsOn }: Span,
) =>
  pauses.some(
    (pause) =>
      pause.startsOn <= endsOn &&
      (pause.resumedOn === null ||
        (pause.resumedOn > startsOn && pause.resumedOn > pause.startsOn)),
  );

export const shareOf = ({ amount, target }: Result) =>
  Math.min(1, amount / target);

/** Targets that follow each other with the same period. */
interface Stretch {
  period: HabitPeriod;
  targets: Target[];
  startsOn: string;
  /** The day before another period began, or null for the current one. */
  endsOn: string | null;
}

function toStretches(targets: Target[]): Stretch[] {
  const stretches: Stretch[] = [];
  for (const target of targets) {
    const { period, startsOn } = target;
    const last = stretches.at(-1);
    if (last?.period === period) {
      last.targets.push(target);
      continue;
    }
    if (last) last.endsOn = addDays(startsOn, -1);
    stretches.push({ period, targets: [target], startsOn, endsOn: null });
  }
  return stretches;
}

/** The results of one stretch, the latest first. */
function* resultsOf(
  history: HabitHistory,
  { period, targets, startsOn, endsOn }: Stretch,
  today: string,
): Generator<Result> {
  let span = periodOf(period, endsOn ?? today);
  while (span.endsOn >= startsOn) {
    const { endsOn: last } = span;
    const target =
      targets.findLast((target) => target.startsOn <= last) ?? targets[0];
    if (!target) return;
    // What was done earlier in the week counts, even if the target was daily
    // then. What was done after the period changed belongs to the new one.
    const until = endsOn !== null && endsOn < last ? endsOn : last;
    const amount = amountIn(history.amounts, span.startsOn, until);
    const isPartial =
      span.startsOn < startsOn || until < last || isPausedIn(history, span);
    const state =
      amount >= target.amount
        ? 'met'
        : endsOn === null && last >= today
          ? 'open'
          : isPartial
            ? 'skipped'
            : 'missed';
    yield { ...span, period, amount, target: target.amount, state };
    span = periodOf(period, addDays(span.startsOn, -1));
  }
}

/** Every result, the latest first. The first is the current period's. */
export const findResults = (history: HabitHistory, today: string): Result[] =>
  toStretches(history.targets)
    .toReversed()
    .flatMap((stretch) => [...resultsOf(history, stretch, today)]);

/**
 * How many targets were met in a row, now and at best. Only since the period
 * last changed, because days and weeks cannot be added together.
 */
export function findStreaks(results: Result[]): {
  streak: number;
  bestStreak: number;
} {
  let run = 0;
  let bestStreak = 0;
  let streak: number | undefined;
  for (const { period, state } of results) {
    if (period !== results[0]?.period) break;
    if (state === 'met') {
      run += 1;
      bestStreak = Math.max(bestStreak, run);
    } else if (state === 'missed') {
      streak ??= run;
      run = 0;
    }
  }
  return { streak: streak ?? run, bestStreak };
}

/**
 * The average share of each target that was met, from 0 to 1, for periods that
 * start within these dates. Longer ones count for more, because the period may
 * have changed. Null if nothing counts.
 */
export function findConsistency(
  results: Result[],
  from: string,
  to: string,
): number | null {
  let share = 0;
  let days = 0;
  for (const result of results) {
    if (result.startsOn < from || result.startsOn > to) continue;
    if (result.state !== 'met' && result.state !== 'missed') continue;
    const length = countDays(result.startsOn, result.endsOn);
    share += shareOf(result) * length;
    days += length;
  }
  return days ? share / days : null;
}

export const average = (values: (number | null)[]): number | null => {
  const known = values.filter((value) => value !== null);
  return known.length
    ? known.reduce((total, value) => total + value, 0) / known.length
    : null;
};
