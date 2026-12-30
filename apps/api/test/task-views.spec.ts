import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UNKNOWN_ID, useSignedInApp } from './signed-in-app.js';

const TODAY = '2026-07-02';
const YESTERDAY = '2026-07-01';
const TOMORROW = '2026-07-03';

// Only the date, because the database client needs working timers. This runs
// before the app's own setup, so that the session is valid at this time.
const setTime = (now: string) =>
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(now) });
beforeEach(() => void setTime(`${TODAY}T12:00:00Z`));
afterEach(() => void vi.useRealTimers());

const app = useSignedInApp();
const { send } = app;

async function add(path: string, input: object) {
  const { body } = await send('post', path, input).expect(201);
  return (body as { id: string }).id;
}

/** Each task is a minute newer than the one before. */
async function addTasks(tasks: Record<string, object>) {
  let minutes = 0;
  for (const [title, input] of Object.entries(tasks)) {
    const id = await add('/tasks', { title, ...input });
    const createdAt = new Date(Date.UTC(2026, 0, 1, 0, minutes++));
    await app.prisma.task.update({ where: { id }, data: { createdAt } });
  }
}

async function archive(title: string) {
  const task = await app.prisma.task.findFirstOrThrow({ where: { title } });
  await send('post', `/tasks/${task.id}/archive`).expect(200);
}

async function titles(query = '') {
  const { body } = await send('get', `/tasks${query}`).expect(200);
  return (body as { items: { title: string }[] }).items.map(
    ({ title }) => title,
  );
}

const scheduled = (dueDate: string) => ({ action: 'scheduled', dueDate });

describe('views', () => {
  it.each(['inbox', 'waiting', 'someday', 'next', 'scheduled'])(
    '%s shows its unfinished tasks that are not archived, newest first',
    async (action) => {
      const other = action === 'inbox' ? 'someday' : 'inbox';
      const input = { action, dueDate: TODAY };
      await addTasks({
        'Not started': input,
        'In progress': { ...input, status: 'in_progress' },
        Done: { ...input, status: 'done' },
        'Not doing': { ...input, status: 'not_doing' },
        Archived: input,
        Elsewhere: { action: other },
      });
      await archive('Archived');
      expect(await titles(`?view=${action}`)).toEqual([
        'In progress',
        'Not started',
      ]);
    },
  );

  it('next also shows unfinished scheduled tasks that are due', async () => {
    await addTasks({
      Overdue: scheduled(YESTERDAY),
      Due: scheduled(TODAY),
      Later: scheduled(TOMORROW),
      Done: { ...scheduled(TODAY), status: 'done' },
      Archived: scheduled(TODAY),
      'Due but waiting': { action: 'waiting', dueDate: TODAY },
    });
    await archive('Archived');
    expect(await titles('?view=next')).toEqual(['Due', 'Overdue']);
    expect(await titles('?view=scheduled')).toEqual([
      'Overdue',
      'Due',
      'Later',
    ]);
  });

  it('next is sorted by priority, then newest first', async () => {
    await addTasks({
      High: { action: 'next', priority: 'high' },
      Low: { action: 'next', priority: 'low' },
      'Medium, scheduled': { ...scheduled(TODAY), priority: 'medium' },
      None: { action: 'next' },
      'High, newer': { action: 'next', priority: 'high' },
    });
    expect(await titles('?view=next')).toEqual([
      'High, newer',
      'High',
      'Medium, scheduled',
      'Low',
      'None',
    ]);
  });

  it('completed shows the most recently finished first', async () => {
    await addTasks({ First: {}, Second: {}, Unfinished: {}, Archived: {} });
    const finish = async (title: string, status: string, time: string) => {
      setTime(`${TODAY}T${time}Z`);
      const task = await app.prisma.task.findFirstOrThrow({ where: { title } });
      await send('patch', `/tasks/${task.id}`, { status }).expect(200);
    };
    await finish('Second', 'done', '13:00:00');
    await finish('First', 'not_doing', '14:00:00');
    await finish('Archived', 'done', '15:00:00');
    await archive('Archived');
    expect(await titles('?view=completed')).toEqual(['First', 'Second']);
  });

  it('archived shows archived tasks whatever their status', async () => {
    await addTasks({ Done: { status: 'done' }, Unfinished: {}, Active: {} });
    await archive('Unfinished');
    await archive('Done');
    expect(await titles('?view=archived')).toEqual(['Unfinished', 'Done']);
  });

  it('active shows everything that is not archived', async () => {
    await addTasks({ Done: { status: 'done' }, Archived: {}, Active: {} });
    await archive('Archived');
    expect(await titles('?view=active')).toEqual(['Active', 'Done']);
  });

  it('due_soon shows open tasks due within 7 days, whatever their list', async () => {
    await addTasks({
      'In 7 days': { action: 'waiting', dueDate: '2026-07-09' },
      'In 8 days': scheduled('2026-07-10'),
      'Tomorrow, low': { ...scheduled(TOMORROW), priority: 'low' },
      'Tomorrow, high': {
        action: 'someday',
        dueDate: TOMORROW,
        priority: 'high',
      },
      Today: { dueDate: TODAY, status: 'in_progress' },
      Overdue: { action: 'next', dueDate: YESTERDAY },
      Done: { dueDate: TODAY, status: 'done' },
      'Not doing': { dueDate: TODAY, status: 'not_doing' },
      Archived: { dueDate: TODAY },
      'No date': { action: 'next' },
    });
    await archive('Archived');
    expect(await titles('?view=due_soon')).toEqual([
      'Overdue',
      'Today',
      'Tomorrow, high',
      'Tomorrow, low',
      'In 7 days',
    ]);
  });

  it('done_today shows what was done today, the latest first', async () => {
    await addTasks({
      First: {},
      Second: {},
      'Not doing': {},
      Archived: {},
      Yesterday: {},
      Unfinished: {},
    });
    const finish = async (title: string, status: string, time: string) => {
      setTime(time);
      const task = await app.prisma.task.findFirstOrThrow({ where: { title } });
      await send('patch', `/tasks/${task.id}`, { status }).expect(200);
    };
    // Midnight in London is 23:00 UTC.
    await finish('Yesterday', 'done', '2026-07-02T22:59:59Z');
    await finish('First', 'done', '2026-07-02T23:00:00Z');
    await finish('Second', 'done', '2026-07-03T09:00:00Z');
    await finish('Not doing', 'not_doing', '2026-07-03T10:00:00Z');
    await finish('Archived', 'done', '2026-07-03T11:00:00Z');
    await archive('Archived');
    expect(await titles('?view=done_today')).toEqual(['Second', 'First']);
  });

  it('shows every task without a view', async () => {
    await addTasks({ Done: { status: 'done' }, Archived: {}, Active: {} });
    await archive('Archived');
    expect(await titles()).toEqual(['Active', 'Archived', 'Done']);
  });
});

describe('today', () => {
  // In summer, midnight in London is 23:00 UTC.
  it.each([
    ['before midnight in London', '2026-07-02T22:59:59Z', undefined, []],
    ['after midnight in London', '2026-07-02T23:00:00Z', undefined, ['Task']],
    [
      'before midnight in New York',
      '2026-07-03T03:59:59Z',
      'America/New_York',
      [],
    ],
    [
      'after midnight in New York',
      '2026-07-03T04:00:00Z',
      'America/New_York',
      ['Task'],
    ],
  ])("follows the user's time zone: %s", async (_, now, timeZone, expected) => {
    await app.prisma.user.update({
      where: { email: 'owner@example.com' },
      data: { timeZone },
    });
    await addTasks({ Task: scheduled(TOMORROW) });
    setTime(now);
    expect(await titles('?view=next')).toEqual(expected);
  });
});

describe('filters', () => {
  let areaId: string;
  let projectId: string;

  beforeEach(async () => {
    areaId = await add('/areas', { name: 'Home' });
    projectId = await add('/projects', { name: 'Garden', areaId });
    const otherProject = await add('/projects', { name: 'Report' });
    await addTasks({
      'In project': { projectId },
      'In project, due': { projectId, ...scheduled(TODAY) },
      'In area': { areaId },
      'In area, next': { areaId, action: 'next' },
      'In other project': { projectId: otherProject, action: 'next' },
      Loose: { action: 'next' },
    });
  });

  it('by project', async () => {
    expect(await titles(`?projectId=${projectId}`)).toEqual([
      'In project, due',
      'In project',
    ]);
  });

  it("by area, including its projects' tasks", async () => {
    expect(await titles(`?areaId=${areaId}`)).toEqual([
      'In area, next',
      'In area',
      'In project, due',
      'In project',
    ]);
  });

  it('together with a view', async () => {
    expect(await titles(`?view=next&areaId=${areaId}`)).toEqual([
      'In area, next',
      'In project, due',
    ]);
    expect(
      await titles(`?view=inbox&areaId=${areaId}&projectId=${projectId}`),
    ).toEqual(['In project']);
  });

  it('by one or more actions and statuses', async () => {
    await addTasks({
      Started: { projectId, status: 'in_progress' },
      Done: { projectId, status: 'done' },
      'Done, next': { projectId, status: 'done', action: 'next' },
    });
    const list = (query: string) => titles(`?projectId=${projectId}&${query}`);
    expect(await list('status=done')).toEqual(['Done, next', 'Done']);
    // The first tasks were added at the same times as these, so sort by title.
    expect(
      await list('status=not_started&status=in_progress&sort=title'),
    ).toEqual(['In project', 'In project, due', 'Started']);
    expect(await list('action=next&action=scheduled&sort=title')).toEqual([
      'Done, next',
      'In project, due',
    ]);
    expect(await list('action=inbox&status=done')).toEqual(['Done']);
  });

  it('show nothing for something missing or not theirs', async () => {
    const { areas, projects } = app.others;
    await app.prisma.task.update({
      where: { id: app.others.tasks },
      data: { projectId: projects },
    });
    expect(await titles(`?projectId=${UNKNOWN_ID}`)).toEqual([]);
    expect(await titles(`?projectId=${projects}`)).toEqual([]);
    expect(await titles(`?areaId=${areas}`)).toEqual([]);
  });
});

describe('sorting', () => {
  beforeEach(async () => {
    const work = await add('/areas', { name: 'work' });
    const home = await add('/areas', { name: 'Home' });
    const garden = await add('/projects', { name: 'garden', areaId: home });
    const report = await add('/projects', { name: 'Report', areaId: work });
    await addTasks({
      banana: {
        projectId: report,
        priority: 'low',
        status: 'done',
        dueDate: TODAY,
      },
      Apple: { projectId: garden, action: 'someday', dueDate: YESTERDAY },
      cherry: { areaId: work, priority: 'high', status: 'in_progress' },
      Date: { action: 'next', priority: 'high' },
    });
  });

  // Ties are newest first, and empty values are last in both directions.
  it.each([
    ['title', 'Apple banana cherry Date', 'Date cherry banana Apple'],
    ['status', 'Date Apple cherry banana', 'banana cherry Date Apple'],
    ['priority', 'Date cherry banana Apple', 'banana Date cherry Apple'],
    ['dueDate', 'Apple banana Date cherry', 'banana Apple Date cherry'],
    ['project', 'Apple banana Date cherry', 'banana Apple Date cherry'],
    // A task in a project sorts by the project's area.
    ['area', 'Apple cherry banana Date', 'cherry banana Apple Date'],
    ['action', 'cherry banana Date Apple', 'Apple Date cherry banana'],
  ])('by %s', async (sort, ascending, descending) => {
    expect(await titles(`?sort=${sort}`)).toEqual(ascending.split(' '));
    expect(await titles(`?sort=${sort}&direction=desc`)).toEqual(
      descending.split(' '),
    );
  });

  it("replaces a view's own order, which then decides ties", async () => {
    await addTasks({
      'Later, newer': scheduled(TOMORROW),
      Sooner: scheduled(YESTERDAY),
      'Newest, high': { ...scheduled(TOMORROW), priority: 'high' },
    });
    expect(await titles('?view=scheduled&sort=priority')).toEqual([
      'Newest, high',
      'Sooner',
      'Later, newer',
    ]);
  });

  it('works together with a filter', async () => {
    const { id } = await app.prisma.area.findFirstOrThrow({
      where: { name: 'work' },
    });
    expect(await titles(`?areaId=${id}&sort=title`)).toEqual([
      'banana',
      'cherry',
    ]);
  });
});

it.each([
  ['view', '?view=today'],
  ['view', '?view='],
  ['view', '?view=next&view=inbox'],
  ['projectId', '?projectId=nope'],
  ['areaId', '?areaId='],
  ['action', '?action=next&action=later'],
  ['status', '?status='],
  ['status', '?status=finished'],
  ['sort', '?sort=name'],
  ['direction', '?sort=title&direction=up'],
  ['page', '?page=1'],
])('rejects an invalid %s: %s', async (field, query) => {
  const { body } = await send('get', `/tasks${query}`).expect(400);
  expect(body).toMatchObject({ fields: [{ field }] });
});
