import type { Prisma } from '../generated/prisma/client.js';
import { fromDatabaseDate } from '../dates/database-date.js';
import type { Target } from './target.js';

/** Everything that is needed to describe a habit. */
export const habitInclude = {
  targets: { orderBy: { startsOn: 'asc' } },
  pauses: { orderBy: { startsOn: 'asc' } },
  days: true,
} satisfies Prisma.HabitInclude;

export type HabitRow = Prisma.HabitGetPayload<{
  include: typeof habitInclude;
}>;

/** In the order that they applied. */
export const toTargets = ({ targets }: Pick<HabitRow, 'targets'>): Target[] =>
  targets.map(({ startsOn, amount, period }) => ({
    startsOn: fromDatabaseDate(startsOn),
    amount: amount.toNumber(),
    period,
  }));

/** The one that applies now. Each habit is created with its first. */
export function newestTarget(habit: Pick<HabitRow, 'targets'>): Target {
  const newest = toTargets(habit).at(-1);
  if (!newest) throw new Error('A habit has no target');
  return newest;
}

/** The first day of the current pause, if it is paused. */
export function pausedOn({ pauses }: Pick<HabitRow, 'pauses'>): string | null {
  const open = pauses.find(
    ({ reason, resumedOn }) => reason === 'paused' && !resumedOn,
  );
  return open ? fromDatabaseDate(open.startsOn) : null;
}
