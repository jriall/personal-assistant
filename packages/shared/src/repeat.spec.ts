import type { RecurringTask, Schedule } from '@personal-assistant/api-client';
import { describe, expect, it } from 'vitest';
import {
  changedParts,
  changedSettings,
  changeOften,
  newRepeat,
  parseEvery,
  previewedSchedule,
  toRecurringTaskDraft,
  toRepeatDraft,
  toSchedule,
} from './repeat';

const saved: Schedule = {
  repeatFrom: 'schedule',
  every: 1,
  unit: 'month',
  startsOn: '2027-01-27',
};

it.each([
  ['1', 1],
  [' 3 ', 3],
  ['365', 365],
  ['366', undefined],
  ['0', undefined],
  ['-1', undefined],
  ['1.5', undefined],
  ['1e2', undefined],
  ['', undefined],
])('reads "%s" as %s', (text, expected) => {
  expect(parseEvery(text)).toBe(expected);
});

describe('a schedule in a form', () => {
  it('shows a common one by name, and any other as custom', () => {
    expect(toRepeatDraft(saved).often).toBe('month');
    expect(toRepeatDraft({ ...saved, every: 3 }).often).toBe('custom');
    // There is no choice of its own for every day.
    expect(toRepeatDraft({ ...saved, unit: 'day' }).often).toBe('custom');
  });

  it('is not complete without a first date and a number', () => {
    expect(toSchedule(newRepeat('week', null))).toBeUndefined();
    const draft = newRepeat('week', '2027-01-27');
    expect(toSchedule(draft)).toEqual({ ...saved, unit: 'week' });
    expect(toSchedule({ ...draft, every: '' })).toBeUndefined();
  });

  it('returns to every one when a common choice is made', () => {
    const draft = toRepeatDraft({ ...saved, every: 3 });
    expect(toSchedule(changeOften(draft, 'year'))).toEqual({
      ...saved,
      unit: 'year',
    });
    expect(toSchedule(changeOften(draft, 'custom'))?.every).toBe(3);
  });
});

it('sends only the parts of a schedule that changed', () => {
  expect(changedParts(saved, { ...saved })).toEqual({});
  expect(
    changedParts(saved, { ...saved, repeatFrom: 'completion', every: 2 }),
  ).toEqual({ repeatFrom: 'completion', every: 2 });
  expect(changedParts(saved, { ...saved, startsOn: '2027-02-01' })).toEqual({
    startsOn: '2027-02-01',
  });
});

it('describes set dates from the first one that the API chose', () => {
  const dates = ['2027-02-05', '2027-03-05'];
  const query = { repeatFrom: 'schedule' } as const;
  expect(previewedSchedule(saved, query, dates).startsOn).toBe('2027-02-05');
  expect(previewedSchedule(saved, query, undefined)).toEqual(saved);
  expect(previewedSchedule(saved, saved, dates)).toEqual(saved);
});

describe('changes to the settings of a recurring task', () => {
  const recurring: RecurringTask = {
    id: 'c1',
    title: 'Water the plants',
    description: null,
    priority: null,
    projectId: 'house',
    areaId: 'home',
    schedule: saved,
    upcoming: null,
    resumesOn: null,
    lastDoneOn: null,
    pausedAt: null,
    archivedAt: null,
    createdAt: '2026-07-01T09:00:00.000Z',
    updatedAt: '2026-07-01T09:00:00.000Z',
  };
  const draft = toRecurringTaskDraft(recurring);

  it('are empty until something differs', () => {
    expect(changedSettings(recurring, draft)).toEqual({});
    expect(
      changedSettings(recurring, { ...draft, title: ' Water the plants ' }),
    ).toEqual({});
  });

  it('send the project and area together', () => {
    expect(
      changedSettings(recurring, { ...draft, projectId: null, areaId: 'work' }),
    ).toEqual({ projectId: null, areaId: 'work' });
    expect(
      changedSettings(recurring, { ...draft, projectId: 'shed', areaId: 'x' }),
    ).toEqual({ projectId: 'shed', areaId: null });
  });

  it('are not known while the schedule is not complete', () => {
    const repeat = { ...draft.repeat, startsOn: null };
    expect(changedSettings(recurring, { ...draft, repeat })).toBeUndefined();
  });
});
