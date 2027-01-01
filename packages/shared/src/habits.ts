import type {
  Habit,
  HabitDay,
  HabitDays,
  HabitPeriod,
  HabitResult,
  HabitSpan,
  HabitsHistory,
  UpdateHabit,
} from '@personal-assistant/api-client';
import {
  addDays,
  getDaysInMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { dateFormatter, formatShort, fromDate, toDate } from './dates';
import { formatToday } from './home';
import { EMPTY, type Option } from './options';
import { countLabel } from './paging';

// The limits that the API has.
export const HABIT_REASON_MAX = 500;
export const HABIT_UNIT_MAX = 30;
const AMOUNT_MAX = 1_000_000;

const numberFormat = new Intl.NumberFormat('en-GB', {
  maximumFractionDigits: 2,
});

/** "1,250.5" */
export const formatAmount = (amount: number, unit: string | null = null) =>
  `${numberFormat.format(amount)}${unit === null ? '' : ` ${unit}`}`;

/** "12K", for a day of a habit, which has little room. */
export function formatShortAmount(amount: number) {
  const rounded = Number(amount.toPrecision(4));
  const [size, unit] =
    rounded >= 1_000_000
      ? [1_000_000, 'M']
      : rounded >= 1000
        ? [1000, 'K']
        : [1, ''];
  return `${numberFormat.format(rounded / size)}${unit}`;
}

/** "83%". Only what is complete is 100%. */
export const formatShare = (share: number | null) =>
  share === null
    ? EMPTY
    : `${share < 1 ? Math.min(99, Math.round(share * 100)) : 100}%`;

/** How well a target was met, from none to all of it, to choose a colour. */
export const levelOf = (share: number): 0 | 1 | 2 | 3 | 4 =>
  share <= 0 ? 0 : share < 0.5 ? 1 : share < 0.8 ? 2 : share < 1 ? 3 : 4;

/** "Twice a week", or "2 litres a day" */
export function describeTarget({
  targetAmount: amount,
  targetPeriod: period,
  unit,
}: Pick<Habit, 'targetAmount' | 'targetPeriod' | 'unit'>) {
  if (unit !== null) return `${formatAmount(amount, unit)} a ${period}`;
  if (amount === 1) return period === 'day' ? 'Every day' : `Once a ${period}`;
  if (amount === 2) return `Twice a ${period}`;
  return `${formatAmount(amount)} times a ${period}`;
}

/** "4 weeks" */
export const formatStreak = (length: number, { targetPeriod }: Habit) =>
  length === 0 ? 'None' : countLabel(length, targetPeriod);

const currentPeriods = {
  day: 'today',
  week: 'this week',
  month: 'this month',
} satisfies Record<HabitPeriod, string>;

/** "1 of 3 this week" */
export const describeCurrent = ({
  progress: {
    current: { amount, target, period },
  },
  unit,
}: Pick<Habit, 'progress' | 'unit'>) =>
  `${formatAmount(amount)} of ${formatAmount(target, unit)} ${currentPeriods[period]}`;

/**
 * How a habit did in the week shown. That is the period it is in now for this
 * week, and what each period came to for an earlier one.
 */
export function describeWeek(
  habit: Habit,
  results: HabitResult[],
  isThisWeek: boolean,
): { text: string; share: number } {
  if (isThisWeek) {
    return habit.pausedOn
      ? { text: `Since ${formatShort(habit.pausedOn)}`, share: 0 }
      : { text: describeCurrent(habit), share: habit.progress.current.share };
  }
  const last = results.at(-1);
  if (!last) return { text: EMPTY, share: 0 };
  if (last.period === 'day') {
    const days = results.filter(
      ({ period, state }) => period === 'day' && state !== 'skipped',
    );
    const met = days.filter(({ state }) => state === 'met').length;
    return days.length === 0
      ? { text: 'Paused', share: 0 }
      : {
          text: `${met} of ${countLabel(days.length, 'day')}`,
          share: met / days.length,
        };
  }
  const total = `${formatAmount(last.amount)} of ${formatAmount(last.target, habit.unit)}`;
  const text =
    last.period === 'month'
      ? `${total} in ${formatShort(last.startsOn).split(' ')[1]}`
      : total;
  return {
    // Otherwise one that was paused would look missed.
    text: last.state === 'skipped' ? `${text}, not counted` : text,
    share: last.share,
  };
}

/** "Wednesday 30 December: 1 of 2" */
export function describeHabitDay(
  day: HabitDay,
  { unit, progress }: Pick<Habit, 'unit' | 'progress'>,
  results: HabitDays['results'],
) {
  const daily = results.find(
    ({ period, startsOn }) => period === 'day' && startsOn === day.date,
  );
  const describe = () => {
    if (!day.canRecord) {
      return day.date > progress.date ? 'not yet' : 'before it started';
    }
    if (day.amount === 0) return day.isPaused ? 'paused' : 'nothing';
    if (daily && (unit !== null || daily.target > 1)) {
      return `${formatAmount(day.amount)} of ${formatAmount(daily.target, unit)}`;
    }
    if (unit !== null) return formatAmount(day.amount, unit);
    return day.amount === 1 ? 'done' : `done ${formatAmount(day.amount)} times`;
  };
  return `${formatToday(day.date)}: ${describe()}`;
}

/** What the button of a habit does when it is pressed. */
export function describePress({
  unit,
  step,
  targetAmount,
  targetPeriod,
  progress,
}: Habit) {
  if (progress.nextAmount === 0) return 'Undo today';
  if (unit !== null) return `Add ${formatAmount(step, unit)}`;
  return targetPeriod === 'day' && targetAmount > 1
    ? 'Add one'
    : 'Mark done today';
}

/**
 * Whether a change to the total of a day finishes the habit for that day: a
 * daily target is met, or a weekly or monthly habit is done for the first time.
 */
export const finishesHabitDay = (
  { targetAmount, targetPeriod }: Pick<Habit, 'targetAmount' | 'targetPeriod'>,
  { amount, from }: { amount: number; from: number },
) =>
  targetPeriod === 'day'
    ? from < targetAmount && amount >= targetAmount
    : from === 0 && amount > 0;

/** "Go to the gym: target met, 4 weeks in a row" */
export function describeMet({ name, progress: { current, streak } }: Habit) {
  const row =
    streak > 1 ? `, ${countLabel(streak, current.period)} in a row` : '';
  return `${name}: target met${row}`;
}

/** The habits in the groups that they are shown in, without empty ones. */
export const groupHabits = (habits: Habit[]) =>
  [
    { title: 'Every day', period: 'day' },
    { title: 'Every week', period: 'week' },
    { title: 'Every month', period: 'month' },
    { title: 'Paused', period: null },
  ]
    .map(({ title, period }) => ({
      title,
      habits: habits.filter(
        ({ pausedOn, targetPeriod }) =>
          (pausedOn === null ? targetPeriod : null) === period,
      ),
    }))
    .filter((group) => group.habits.length > 0);

/** "4 of 9 targets met so far. Your longest daily streak is Read, at 6 days." */
export function summariseHabits(habits: Habit[]) {
  const running = habits.filter(({ pausedOn }) => pausedOn === null);
  if (running.length === 0) return 'All of your habits are paused.';
  const met = running.filter(
    ({ progress }) => progress.current.state === 'met',
  ).length;
  const [longest] = running
    .filter(
      ({ targetPeriod, progress }) =>
        targetPeriod === 'day' && progress.streak > 1,
    )
    .sort((a, b) => b.progress.streak - a.progress.streak);
  const start = `${met} of ${countLabel(running.length, 'target')} met so far.`;
  return longest
    ? `${start} Your longest daily streak is ${longest.name}, at ${countLabel(longest.progress.streak, 'day')}.`
    : start;
}

/** The dates from Monday to Sunday, some weeks before or after a date. */
export function weekOf(date: string, weeksAfter = 0) {
  const monday = startOfWeek(toDate(date), { weekStartsOn: 1 });
  return Array.from({ length: 7 }, (_, index) =>
    fromDate(addDays(monday, weeksAfter * 7 + index)),
  );
}

export const habitPeriodOptions: Option<HabitPeriod>[] = [
  { value: 'day', label: 'a day' },
  { value: 'week', label: 'a week' },
  { value: 'month', label: 'a month' },
];

/** Undefined if it is not an amount that the API accepts. */
export function parseAmount(text: string) {
  // Some people and keyboards write 7.5 as 7,5.
  const typed = text.trim().replace(',', '.');
  const amount = Number(typed);
  return /^\d*\.?\d{0,2}$/.test(typed) &&
    /\d/.test(typed) &&
    amount <= AMOUNT_MAX
    ? amount
    : undefined;
}

/** Adds to what is typed in a form, or takes away from it, but not below 0. */
export const changeAmount = (text: string, change: number) =>
  String(
    Math.max(0, Math.round(((parseAmount(text) ?? 0) + change) * 100) / 100),
  );

/** What has been typed and chosen in a form. */
export type HabitInput = {
  name: string;
  reason: string;
  /** Whether it counts an amount, and not how many times it was done. */
  isAmount: boolean;
  target: string;
  unit: string;
  period: HabitPeriod;
  step: string;
};

export const toHabitInput = (saved?: Habit): HabitInput => ({
  name: saved?.name ?? '',
  reason: saved?.reason ?? '',
  isAmount: !!saved && saved.unit !== null,
  target: String(saved?.targetAmount ?? 1),
  unit: saved?.unit ?? '',
  period: saved?.targetPeriod ?? 'day',
  step: String(saved?.step ?? 1),
});

/** The target to save, or undefined until all of it is filled in. */
function readTarget({ isAmount, target, unit, period, step }: HabitInput) {
  const targetAmount = parseAmount(target);
  if (!targetAmount) return undefined;
  if (!isAmount) {
    return Number.isInteger(targetAmount)
      ? { targetAmount, targetPeriod: period, unit: null }
      : undefined;
  }
  const each = parseAmount(step);
  return each && unit.trim()
    ? { targetAmount, targetPeriod: period, unit: unit.trim(), step: each }
    : undefined;
}

/** The habit to save, or undefined until everything needed is filled in. */
export function readHabitInput(input: HabitInput) {
  const name = input.name.trim();
  const target = readTarget(input);
  return name && target
    ? { name, reason: input.reason.trim() || null, ...target }
    : undefined;
}

/** "3 times a week. Any days will do. Your streak counts weeks in a row." */
export function previewHabit(input: HabitInput) {
  const target = readTarget(input);
  if (!target) {
    return input.isAmount
      ? 'Choose a target, its unit and what each press adds.'
      : 'Choose a target.';
  }
  const { period } = input;
  return [
    `${describeTarget(target)}.`,
    ...(period === 'day' ? [] : ['Any days will do.']),
    `Your streak counts ${period}s in a row.`,
  ].join(' ');
}

/** What saving a form would change, or undefined until it is filled in. */
export function changedHabitParts(
  saved: Habit,
  input: HabitInput,
): UpdateHabit | undefined {
  const values = readHabitInput(input);
  if (!values) return undefined;
  // A null unit means that it counts times done, which cannot change.
  const { unit, ...rest } = values;
  const next: UpdateHabit = unit === null ? rest : { ...rest, unit };
  return Object.fromEntries(
    Object.entries(next).filter(
      ([field, value]) => saved[field as keyof UpdateHabit] !== value,
    ),
  );
}

/** What changing the target does to earlier results and the streak. */
export function previewHabitChange(saved: Habit, input: HabitInput) {
  const changes = changedHabitParts(saved, input);
  if (changes?.targetPeriod) {
    return `This counts from today and starts a new streak, in ${input.period}s. Your past results stay as they are.`;
  }
  return changes?.targetAmount
    ? `The new target counts from ${saved.targetPeriod === 'day' ? 'today' : `this ${saved.targetPeriod}`}, and your past results stay as they are.`
    : previewHabit(input);
}

/** "2 of 3", and which period that was for, to describe a bar of a chart. */
export function describeResult(
  { period, startsOn, amount, target, state }: HabitResult,
  { unit, progress }: Pick<Habit, 'unit' | 'progress'>,
) {
  const isCurrent = startsOn === progress.current.startsOn;
  const when =
    period === 'week'
      ? `Week of ${formatShort(startsOn)}`
      : period === 'month'
        ? formatMonth(startsOn)
        : formatToday(startsOn);
  const notes = [
    ...(isCurrent && state !== 'met' ? ['so far'] : []),
    ...(state === 'skipped' ? ['not counted'] : []),
  ];
  return {
    value: `${formatAmount(amount)} of ${formatAmount(target, unit)}`,
    label: [when, ...notes].join(', '),
  };
}

/** "December 2026" */
export const formatMonth = dateFormatter({ month: 'long', year: 'numeric' });

/** Every date of a month, some months before the one that a date is in. */
export function monthOf(date: string, monthsAgo = 0) {
  const first = startOfMonth(subMonths(toDate(date), monthsAgo));
  return Array.from({ length: getDaysInMonth(first) }, (_, index) =>
    fromDate(addDays(first, index)),
  );
}

/** How far back the history goes, in weeks. */
export const historyRanges: (Option<number> & { name: string })[] = [
  { value: 12, label: '12 weeks', name: '12 weeks' },
  { value: 26, label: '6 months', name: '6 months' },
  { value: 52, label: 'Year', name: 'year' },
];

/** "consistent over the last 12 weeks, up 4 points on the 12 weeks before" */
export function describeConsistency(
  {
    consistency,
    previousConsistency,
  }: Pick<HabitsHistory, 'consistency' | 'previousConsistency'>,
  /** From `historyRanges`. */
  range: string,
) {
  if (consistency === null) {
    return 'Nothing counts yet. The first day, week or month has to end first.';
  }
  const start = `consistent over the last ${range}`;
  if (previousConsistency === null) return start;
  const points =
    Math.round(consistency * 100) - Math.round(previousConsistency * 100);
  return points === 0
    ? `${start}, the same as the ${range} before`
    : `${start}, ${points > 0 ? 'up' : 'down'} ${countLabel(Math.abs(points), 'point')} on the ${range} before`;
}

/** "Week of 28 Dec: 50% so far" */
export function describeSpan(
  { startsOn, share, isCurrent, isPaused }: HabitSpan,
  { targetPeriod }: Pick<Habit, 'targetPeriod'>,
) {
  const when =
    targetPeriod === 'month'
      ? formatMonth(startsOn)
      : `Week of ${formatShort(startsOn)}`;
  const result =
    share === null
      ? isPaused
        ? 'paused'
        : 'not counted'
      : `${formatShare(share)}${isCurrent ? ' so far' : ''}`;
  return `${when}: ${result}`;
}

/** What each colour in the history means, in the order of `levelOf`. */
export const levelLabels = [
  'None',
  'Under half',
  'Half or more',
  '80% or more',
  'All',
];

/** How many daily habits still have something to do today. */
export const countDailyLeft = (habits: Habit[]) =>
  habits.filter(
    ({ pausedOn, targetPeriod, progress }) =>
      pausedOn === null &&
      targetPeriod === 'day' &&
      progress.current.state !== 'met',
  ).length;

/** What the homepage says about a habit, with only what is unusual as a note. */
export function describeHabitToday(habit: Habit) {
  const { targetAmount, unit, progress } = habit;
  const { current, daysLeft, isNeededToday, todayAmount } = progress;
  const isMet = current.state === 'met';
  const isDaily = current.period === 'day';
  const isOnce = unit === null && targetAmount === 1;
  // Only an amount can be added to again on the same day.
  const isUsedToday = !isDaily && unit === null && todayAmount > 0;
  const usableDays = isUsedToday ? daysLeft - 1 : daysLeft;
  const progressText = !isOnce
    ? describeCurrent(habit)
    : isMet || isDaily
      ? null
      : `Once ${currentPeriods[current.period]}`;
  return {
    isDoneToday: isMet || isUsedToday,
    isUrgent: isNeededToday,
    note: isNeededToday
      ? 'Needed today'
      : !isMet && !isDaily && usableDays > 0 && usableDays <= 2
        ? `${countLabel(usableDays, 'day')} left`
        : null,
    progress: progressText,
    // The green tick shows this, but a screen reader cannot tell its colour.
    spokenProgress: isOnce && isMet ? 'Done' : progressText,
  };
}
