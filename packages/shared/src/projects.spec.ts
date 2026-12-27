import type { Project } from '@personal-assistant/api-client';
import { describe, expect, it } from 'vitest';
import { findFilter } from './options';
import { isProjectOverdue, projectStatusFilters } from './projects';

describe('isProjectOverdue', () => {
  const project: Pick<Project, 'status' | 'dueDate' | 'archivedAt'> = {
    status: 'in_progress',
    dueDate: '2026-07-03',
    archivedAt: null,
  };
  const time = '2026-07-01T09:00:00.000Z';

  it.each([
    ['the day before it is due', project, '2026-07-02', false],
    ['the day it is due', project, '2026-07-03', true],
    ['the day after', project, '2026-07-04', true],
    ['no due date', { ...project, dueDate: null }, '2026-07-04', false],
    ['done', { ...project, status: 'done' as const }, '2026-07-04', false],
    [
      'not doing',
      { ...project, status: 'not_doing' as const },
      '2026-07-04',
      false,
    ],
    ['archived', { ...project, archivedAt: time }, '2026-07-04', false],
  ])('%s', (_, checked, currentDate, expected) => {
    expect(isProjectOverdue(checked, currentDate)).toBe(expected);
  });
});

it('ignores a filter that is missing or unknown', () => {
  expect(findFilter(projectStatusFilters, 'done')).toBe('done');
  expect(findFilter(projectStatusFilters, 'unknown')).toBeNull();
  expect(findFilter(projectStatusFilters, null)).toBeNull();
});
