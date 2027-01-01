import type { Project } from '@personal-assistant/api-client';
import { matchesPlace, matchesProject, matchesView } from './filters';

const time = '2026-07-01T09:00:00.000Z';
const project: Project = {
  id: 'p1',
  name: 'House',
  description: null,
  status: 'in_progress',
  dueDate: '2026-07-03',
  areaId: 'r1',
  cover: null,
  images: [],
  attachments: [],
  archivedAt: null,
  createdAt: time,
  updatedAt: time,
};
const all = { areaId: null, status: null, due: null };

it.each([
  [{ projectId: null, areaId: null }, true],
  [{ projectId: 'p1', areaId: null }, true],
  [{ projectId: 'p1', areaId: 'r1' }, false],
  [{ projectId: 'p1', areaId: 'none' }, true],
  [{ projectId: 'none', areaId: null }, false],
])('matches a place with %j: %s', (filters, expected) => {
  expect(matchesPlace({ projectId: 'p1', areaId: null }, filters)).toBe(
    expected,
  );
});

it('needs a project to match every filter', () => {
  const matches = (filters: object) =>
    matchesProject(project, { ...all, ...filters }, '2026-07-01');
  expect(matches({})).toBe(true);
  expect(matches({ areaId: 'r1', status: 'in_progress' })).toBe(true);
  expect(matches({ areaId: 'r1', status: 'done' })).toBe(false);
  expect(matches({ areaId: 'r2', status: 'in_progress' })).toBe(false);
});

// The same dates as the API's own rules.
it.each([
  ['due in 8 days', {}, '2026-06-25', []],
  ['due in 7 days', {}, '2026-06-26', ['within_week']],
  ['due today', {}, '2026-07-03', ['within_week']],
  ['due yesterday', {}, '2026-07-04', ['overdue']],
  ['done', { status: 'done' as const }, '2026-07-03', []],
  ['archived', { archivedAt: time }, '2026-07-03', []],
  ['without a date', { dueDate: null }, '2026-07-03', ['none']],
])('finds when a project is due: %s', (_, changes, today, expected) => {
  const found = (['overdue', 'within_week', 'none'] as const).filter((due) =>
    matchesProject({ ...project, ...changes }, { ...all, due }, today),
  );
  expect(found).toEqual(expected);
});

const newTask = {
  action: 'next',
  status: 'not_started',
  dueDate: null,
} as const;

// The same rules as the API's `viewQuery`.
it.each([
  [{}, ['next']],
  [{ action: 'inbox' }, ['inbox']],
  [{ action: 'inbox', dueDate: '2026-06-30' }, ['inbox']],
  [{ action: 'scheduled', dueDate: '2026-07-02' }, ['scheduled']],
  [{ action: 'scheduled', dueDate: '2026-07-01' }, ['next', 'scheduled']],
  [{ status: 'done' }, ['completed']],
  [{ status: 'not_doing' }, ['completed']],
] as const)('puts a task with %j in %j', (changes, expected) => {
  const tabs = ['inbox', 'next', 'scheduled', 'completed', 'archived'] as const;
  expect(
    tabs.filter((view) =>
      matchesView({ ...newTask, ...changes }, view, '2026-07-01'),
    ),
  ).toEqual(expected);
});

it.each([
  ['2026-06-30', 'not_started', true],
  ['2026-07-08', 'not_started', true],
  ['2026-07-09', 'not_started', false],
  ['2026-07-01', 'done', false],
  [null, 'not_started', false],
] as const)('is due soon with %s and %s: %s', (dueDate, status, expected) => {
  expect(
    matchesView({ ...newTask, dueDate, status }, 'due_soon', '2026-07-01'),
  ).toBe(expected);
});
