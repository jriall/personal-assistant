import { describe, expect, it } from 'vitest';
import { actionForNewTask, findView, isOverdue, needsDueDate } from './tasks';

describe('isOverdue', () => {
  const task = { dueDate: '2026-07-03', completedAt: null, archivedAt: null };
  const time = '2026-07-01T09:00:00.000Z';

  it.each([
    ['the day before it is due', task, '2026-07-02', false],
    ['the day it is due', task, '2026-07-03', true],
    ['the day after', task, '2026-07-04', true],
    ['no due date', { ...task, dueDate: null }, '2026-07-04', false],
    ['finished', { ...task, completedAt: time }, '2026-07-04', false],
    ['archived', { ...task, archivedAt: time }, '2026-07-04', false],
  ])('%s', (_, checked, currentDate, expected) => {
    expect(isOverdue(checked, currentDate)).toBe(expected);
  });
});

it('opens Inbox when a view is missing or unknown', () => {
  expect(findView('waiting').label).toBe('Waiting');
  expect(findView('unknown').label).toBe('Inbox');
  expect(findView(null).label).toBe('Inbox');
});

it('starts a new task in the current view, if it is an action', () => {
  expect(actionForNewTask('next')).toBe('next');
  expect(actionForNewTask('completed')).toBe('inbox');
});

it('needs a due date only for a scheduled task without one', () => {
  expect(needsDueDate({ action: 'scheduled', dueDate: null })).toBe(true);
  expect(needsDueDate({ action: 'scheduled', dueDate: '2026-07-03' })).toBe(
    false,
  );
  expect(needsDueDate({ action: 'next', dueDate: null })).toBe(false);
});
