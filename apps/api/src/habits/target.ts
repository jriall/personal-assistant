import type { HabitPeriod } from '../generated/prisma/enums.js';
import { periodOf } from './period.js';

/** How much to do, and how often, until the next target starts. */
export interface Target {
  startsOn: string;
  amount: number;
  period: HabitPeriod;
}

/**
 * What the newest target becomes, and whether that replaces it or follows it.
 * Null if nothing changes.
 *
 * A new amount counts from the start of the current period. A new period counts
 * from today, because the days before it were for another one. A target that
 * would start no later than the newest is a correction of it, so it takes its
 * place and its start. This also means that changing a target back on the same
 * day undoes the change.
 */
export function changeTarget(
  newest: Target,
  changes: Partial<Pick<Target, 'amount' | 'period'>>,
  today: string,
): { target: Target; isReplacement: boolean } | null {
  const amount = changes.amount ?? newest.amount;
  const period = changes.period ?? newest.period;
  if (amount === newest.amount && period === newest.period) return null;
  const from =
    period === newest.period ? periodOf(period, today).startsOn : today;
  const isReplacement = from <= newest.startsOn;
  const startsOn = isReplacement ? newest.startsOn : from;
  return { target: { startsOn, amount, period }, isReplacement };
}
