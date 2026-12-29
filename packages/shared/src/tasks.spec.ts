import { describe, expect, it } from 'vitest';
import { actionForNewTask, findView, needsDueDate, taskDue } from './tasks';

describe('taskDue', () => {
  const task = { dueDate: '2026-07-03', completedAt: null, archivedAt: null };
  const time = '2026-07-01T09:00:00.000Z';

  it.each([
    ['the day before it is due', task, '2026-07-02', null],
    ['the day it is due', task, '2026-07-03', 'today'],
    ['the day after', task, '2026-07-04', 'overdue'],
    ['finished', { ...task, completedAt: time }, '2026-07-04', null],
    ['archived', { ...task, archivedAt: time }, '2026-07-04', null],
  ])('%s', (_, checked, currentDate, expected) => {
    expect(taskDue(checked, currentDate)?.urgency).toBe(expected);
  });

  it('is null without a due date', () => {
    expect(taskDue({ ...task, dueDate: null }, '2026-07-04')).toBeNull();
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
