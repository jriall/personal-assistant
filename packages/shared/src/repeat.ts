import type {
  PreviewDates,
  RecurringTask,
  Schedule,
  UpdateRecurringTask,
} from '@personal-assistant/api-client';
import type { Option } from './options';
import { REPEAT_MAX, repeatFromLabels, unitLabels } from './recurring-tasks';

/** How often a form says that something repeats. */
export type Often = 'week' | 'month' | 'year' | 'custom';

const toList = <Value extends string>(
  labels: Record<Value, string>,
): Option<Value>[] =>
  (Object.entries(labels) as [Value, string][]).map(([value, label]) => ({
    value,
    label,
  }));

export const oftenOptions: Option<Often>[] = [
  { value: 'week', label: 'Every week' },
  { value: 'month', label: 'Every month' },
  { value: 'year', label: 'Every year' },
  { value: 'custom', label: 'Custom…' },
];

export const NO_REPEAT = { value: null, label: 'Doesn’t repeat' };

export const unitOptions = toList(unitLabels);
export const repeatFromOptions = toList(repeatFromLabels);

export const EVERY_INVALID = `Enter a number from 1 to ${REPEAT_MAX}`;
export const FIRST_DATE_NEEDED = 'A repeating task needs a first due date';

/** A schedule while it is being typed. */
export type RepeatDraft = {
  often: Often;
  /** The number typed in "every 3 months", which may not be one yet. */
  every: string;
  unit: Schedule['unit'];
  repeatFrom: Schedule['repeatFrom'];
  startsOn: string | null;
};

export const newRepeat = (
  often: Often,
  startsOn: string | null,
): RepeatDraft => ({
  often,
  every: '1',
  unit: often === 'custom' ? 'day' : often,
  repeatFrom: 'schedule',
  startsOn,
});

export const toRepeatDraft = (schedule: Schedule): RepeatDraft => ({
  ...schedule,
  often:
    schedule.every === 1 && schedule.unit !== 'day' ? schedule.unit : 'custom',
  every: String(schedule.every),
});

/** Choosing "custom" keeps the choice before it, to start from. */
export const changeOften = (draft: RepeatDraft, often: Often): RepeatDraft =>
  often === 'custom'
    ? { ...draft, often }
    : { ...draft, often, every: '1', unit: often };

/** Undefined if it is not a number that the API accepts. */
export function parseEvery(text: string) {
  const every = Number(text);
  return /^\d+$/.test(text.trim()) && every >= 1 && every <= REPEAT_MAX
    ? every
    : undefined;
}

/** Undefined until every part of it has been given. */
export function toSchedule({
  every: text,
  unit,
  repeatFrom,
  startsOn,
}: RepeatDraft): Schedule | undefined {
  const every = parseEvery(text);
  return every && startsOn ? { repeatFrom, every, unit, startsOn } : undefined;
}

/**
 * Only the parts that differ, because leaving out the first date lets the API
 * choose it when the kind of repeat changes.
 */
export function changedParts(
  saved: Schedule,
  next: Schedule,
): Partial<Schedule> {
  return {
    ...(next.repeatFrom !== saved.repeatFrom && {
      repeatFrom: next.repeatFrom,
    }),
    ...(next.every !== saved.every && { every: next.every }),
    ...(next.unit !== saved.unit && { unit: next.unit }),
    ...(next.startsOn !== saved.startsOn && { startsOn: next.startsOn }),
  };
}

/**
 * The schedule to describe beside the dates that the API gave for `query`.
 * Changing to set dates without a first date counts from one the API chooses.
 */
export const previewedSchedule = (
  schedule: Schedule,
  query: PreviewDates,
  dates: string[] | undefined,
): Schedule => ({
  ...schedule,
  startsOn:
    (query.repeatFrom === 'schedule' &&
      query.startsOn === undefined &&
      dates?.[0]) ||
    schedule.startsOn,
});

/** The settings of a recurring task while they are being edited. */
export type RecurringTaskDraft = Pick<
  RecurringTask,
  'title' | 'priority' | 'projectId' | 'areaId'
> & { description: string; repeat: RepeatDraft };

export const toRecurringTaskDraft = (
  recurring: RecurringTask,
): RecurringTaskDraft => ({
  title: recurring.title,
  description: recurring.description ?? '',
  priority: recurring.priority,
  projectId: recurring.projectId,
  // In a project, this is the project's.
  areaId: recurring.projectId ? null : recurring.areaId,
  repeat: toRepeatDraft(recurring.schedule),
});

/** Only what differs, or undefined if the schedule is not complete. */
export function changedSettings(
  recurring: RecurringTask,
  draft: RecurringTaskDraft,
): UpdateRecurringTask | undefined {
  const saved = toRecurringTaskDraft(recurring);
  const schedule = toSchedule(draft.repeat);
  if (!schedule) return undefined;
  const scheduleChanges = changedParts(recurring.schedule, schedule);
  return {
    ...(draft.title.trim() !== saved.title && { title: draft.title }),
    ...(draft.description.trim() !== saved.description.trim() && {
      description: draft.description.trim() || null,
    }),
    ...(draft.priority !== saved.priority && { priority: draft.priority }),
    // They count as one, because only one can be set.
    ...((draft.projectId !== saved.projectId ||
      draft.areaId !== saved.areaId) && {
      projectId: draft.projectId,
      areaId: draft.projectId ? null : draft.areaId,
    }),
    ...(Object.keys(scheduleChanges).length > 0 && {
      schedule: scheduleChanges,
    }),
  };
}
