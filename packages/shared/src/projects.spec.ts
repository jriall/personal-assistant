import type { Project } from '@personal-assistant/api-client';
import { describe, expect, it } from 'vitest';
import { findFilter } from './options';
import { projectDue, projectStatusFilters } from './projects';

describe('projectDue', () => {
  const project: Pick<Project, 'status' | 'dueDate' | 'archivedAt'> = {
    status: 'in_progress',
    dueDate: '2026-07-03',
    archivedAt: null,
  };
  const time = '2026-07-01T09:00:00.000Z';

  it.each([
    ['the day before it is due', project, '2026-07-02', null],
    ['the day it is due', project, '2026-07-03', 'today'],
    ['the day after', project, '2026-07-04', 'overdue'],
    ['done', { ...project, status: 'done' as const }, '2026-07-04', null],
    [
      'not doing',
      { ...project, status: 'not_doing' as const },
      '2026-07-04',
      null,
    ],
    ['archived', { ...project, archivedAt: time }, '2026-07-04', null],
  ])('%s', (_, checked, currentDate, expected) => {
    expect(projectDue(checked, currentDate)?.urgency).toBe(expected);
  });

  it('is null without a due date', () => {
    expect(projectDue({ ...project, dueDate: null }, '2026-07-04')).toBeNull();
  });
});

it('ignores a filter that is missing or unknown', () => {
  expect(findFilter(projectStatusFilters, 'done')).toBe('done');
  expect(findFilter(projectStatusFilters, 'unknown')).toBeNull();
  expect(findFilter(projectStatusFilters, null)).toBeNull();
});
