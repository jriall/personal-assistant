import type { Schedule } from '@personal-assistant/api-client';
import { REPEAT_MAX } from '@personal-assistant/shared';

/** How often a form says that something repeats. */
export type Often = 'week' | 'month' | 'year' | 'custom';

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
