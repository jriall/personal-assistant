import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSignedInApp } from './signed-in-app.js';

const TODAY = '2026-07-02';
const YESTERDAY = '2026-07-01';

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
  return body as { id: string; status: string; dueDate: string | null };
}

const createProject = (input: object = {}) =>
  add('/projects', { name: 'Garden', ...input });

/** Each project is a minute newer than the one before. */
async function addProjects(projects: Record<string, object>) {
  let minutes = 0;
  for (const [name, input] of Object.entries(projects)) {
    const { id } = await createProject({ name, ...input });
    const createdAt = new Date(Date.UTC(2026, 0, 1, 0, minutes++));
    await app.prisma.project.update({ where: { id }, data: { createdAt } });
  }
}

async function names(query: string) {
  const { body } = await send('get', `/projects${query}`).expect(200);
  return (body as { items: { name: string }[] }).items.map(({ name }) => name);
}

it('sets, keeps, changes and removes them', async () => {
  const fields = { status: 'in_progress', dueDate: '2028-02-29' };
  const project = await createProject(fields);
  expect(project).toMatchObject(fields);
  const path = `/projects/${project.id}`;
  expect((await send('get', path).expect(200)).body).toEqual(project);
  const list = await send('get', '/projects').expect(200);
  expect(list.body).toEqual({ items: [project], total: 1 });

  const update = async (input: object) =>
    (await send('patch', path, input).expect(200)).body as object;
  expect(await update({ name: 'Shed' })).toMatchObject(fields);
  expect(await update({ status: 'done' })).toMatchObject({
    status: 'done',
    dueDate: fields.dueDate,
  });
  expect(await update({ dueDate: TODAY })).toMatchObject({
    status: 'done',
    dueDate: TODAY,
  });
  expect(await update({ dueDate: null })).toMatchObject({ dueDate: null });
});

it.each([
  ['status', 'blocked'],
  ['status', null],
  ['dueDate', '2026-02-30'],
  ['dueDate', '2026-07-02T00:00:00Z'],
])('rejects a %s of %s', async (field, value) => {
  const rejected = { fields: [{ field }] };
  const input = { name: 'Garden', [field]: value };
  const created = await send('post', '/projects', input).expect(400);
  expect(created.body).toMatchObject(rejected);

  const project = await createProject();
  const path = `/projects/${project.id}`;
  const updated = await send('patch', path, { [field]: value }).expect(400);
  expect(updated.body).toMatchObject(rejected);
  expect((await send('get', path)).body).toEqual(project);
});

it('are independent of the tasks in the project', async () => {
  const fields = { status: 'not_started', dueDate: '2026-07-10' };
  const project = await createProject(fields);
  // Finished and due later, neither of which matches the project.
  const task = await add('/tasks', {
    title: 'Dig',
    projectId: project.id,
    status: 'done',
    dueDate: '2026-12-01',
  });
  const read = async (path: string) => (await send('get', path)).body as object;
  expect(await read(`/projects/${project.id}`)).toEqual(project);

  await send('patch', `/projects/${project.id}`, {
    status: 'not_doing',
    dueDate: null,
  }).expect(200);
  expect(await read(`/tasks/${task.id}`)).toEqual(task);
  // A finished project still accepts tasks.
  await add('/tasks', { title: 'Plant', projectId: project.id });
});

it('filters by status, together with other filters', async () => {
  await addProjects({
    New: {},
    Started: { status: 'in_progress' },
    Finished: { status: 'done' },
    Dropped: { status: 'not_doing' },
    'Started later': { status: 'in_progress', dueDate: TODAY },
  });
  expect(await names('?status=in_progress')).toEqual([
    'Started later',
    'Started',
  ]);
  expect(await names('?status=not_doing')).toEqual(['Dropped']);
  expect(await names('?status=in_progress&due=none')).toEqual(['Started']);
  expect(await names('?status=in_progress&view=archived')).toEqual([]);
});

describe('the due filter', () => {
  beforeEach(async () => {
    await addProjects({
      Undated: {},
      Yesterday: { dueDate: YESTERDAY },
      Today: { dueDate: TODAY },
      'In a week': { dueDate: '2026-07-09' },
      Later: { dueDate: '2026-07-10' },
      Finished: { dueDate: TODAY, status: 'done' },
      Dropped: { dueDate: TODAY, status: 'not_doing' },
      Archived: { dueDate: TODAY },
    });
    const { id } = await app.prisma.project.findFirstOrThrow({
      where: { name: 'Archived' },
    });
    await send('post', `/projects/${id}/archive`).expect(200);
  });

  it.each([
    ['overdue', ['Today', 'Yesterday']],
    ['within_week', ['In a week', 'Today']],
    ['none', ['Undated']],
  ])('%s', async (due, expected) => {
    expect(await names(`?due=${due}`)).toEqual(expected);
  });

  it("uses the date in the user's time zone", async () => {
    // Already 3 July in London, which is an hour ahead of UTC in summer.
    setTime(`${TODAY}T23:30:00Z`);
    expect(await names('?due=within_week')).toEqual(['Later', 'In a week']);
  });
});

it('sorts by status and due date', async () => {
  await addProjects({
    Finished: { status: 'done', dueDate: TODAY },
    Undated: { status: 'in_progress' },
    New: { dueDate: YESTERDAY },
  });
  expect(await names('?sort=status')).toEqual(['New', 'Undated', 'Finished']);
  expect(await names('?sort=status&direction=desc')).toEqual([
    'Finished',
    'Undated',
    'New',
  ]);
  // A project without a due date is last in both directions.
  expect(await names('?sort=dueDate')).toEqual(['New', 'Finished', 'Undated']);
  expect(await names('?sort=dueDate&direction=desc')).toEqual([
    'Finished',
    'New',
    'Undated',
  ]);
});

it.each([
  ['status', '?status=blocked'],
  ['due', '?due=tomorrow'],
])('rejects filtering by an unknown %s', async (field, query) => {
  const { body } = await send('get', `/projects${query}`).expect(400);
  expect(body).toMatchObject({ fields: [{ field }] });
});
