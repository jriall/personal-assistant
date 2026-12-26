import { describe, expect, it } from 'vitest';
import { UNKNOWN_ID, useSignedInApp } from './signed-in-app.js';

type Task = {
  id: string;
  projectId: string | null;
  areaId: string | null;
  completedAt: string | null;
};

const app = useSignedInApp();
const { send } = app;

async function add(path: string, input: object) {
  const { body } = await send('post', path, input).expect(201);
  return body as Task;
}

const createTask = (input: object = {}) =>
  add('/tasks', { title: 'Buy milk', ...input });
const createArea = async () => (await add('/areas', { name: 'Home' })).id;
const createProject = async (input: object = {}) =>
  (await add('/projects', { name: 'Garden', ...input })).id;

const archive = (path: string) => send('post', `${path}/archive`).expect(200);

async function update(id: string, input: object) {
  const { body } = await send('patch', `/tasks/${id}`, input).expect(200);
  return body as Task;
}

async function getTask(id: string) {
  const { body } = await send('get', `/tasks/${id}`).expect(200);
  return body as Task;
}

/** Expects a validation error for one field, and an unchanged task. */
async function expectRejected(task: Task, input: object, field: string) {
  const { body } = await send('patch', `/tasks/${task.id}`, input).expect(400);
  expect(body).toMatchObject({ fields: [{ field }] });
  expect(await getTask(task.id)).toEqual(task);
}

async function expectNotCreated(input: object, field: string) {
  const before = await app.prisma.task.count();
  const { body } = await send('post', '/tasks', {
    title: 'Buy milk',
    ...input,
  }).expect(400);
  expect(body).toMatchObject({ fields: [{ field }] });
  expect(await app.prisma.task.count()).toBe(before);
}

it('saves every field when creating and editing', async () => {
  const projectId = await createProject();
  const fields = {
    action: 'next',
    status: 'in_progress',
    priority: 'high',
    dueDate: '2028-02-29',
    projectId,
  };
  const created = await createTask(fields);
  expect(created).toMatchObject(fields);

  const changes = {
    action: 'someday',
    status: 'not_started',
    priority: null,
    dueDate: null,
    projectId: null,
  };
  const updated = await update(created.id, changes);
  expect(updated).toMatchObject(changes);
  expect(await getTask(created.id)).toEqual(updated);
});

it('leaves omitted fields unchanged', async () => {
  const task = await createTask({
    action: 'scheduled',
    status: 'done',
    priority: 'low',
    dueDate: '2026-01-31',
    areaId: await createArea(),
  });
  expect(await update(task.id, { title: 'Buy tea' })).toEqual({
    ...task,
    title: 'Buy tea',
    updatedAt: expect.any(String),
  });
});

describe('a scheduled task', () => {
  const scheduled = { action: 'scheduled', dueDate: '2026-01-31' };

  it('needs a due date when created', () =>
    expectNotCreated({ action: 'scheduled' }, 'dueDate'));

  it('can be scheduled using a new or existing due date', async () => {
    const { id } = await createTask();
    expect(await update(id, scheduled)).toMatchObject(scheduled);
    const dated = await createTask({ dueDate: '2026-01-31' });
    const { action } = scheduled;
    expect(await update(dated.id, { action })).toMatchObject(scheduled);
  });

  it('cannot be scheduled without a due date', async () => {
    const undated = await createTask();
    await expectRejected(undated, { action: 'scheduled' }, 'dueDate');
    const dated = await createTask({ dueDate: '2026-01-31' });
    const input = { action: 'scheduled', dueDate: null };
    await expectRejected(dated, input, 'dueDate');
  });

  it('keeps its due date until it is no longer scheduled', async () => {
    const task = await createTask(scheduled);
    await expectRejected(task, { dueDate: null }, 'dueDate');
    const input = { action: 'next', dueDate: null };
    expect(await update(task.id, input)).toMatchObject(input);
  });

  it('stays valid when two changes arrive together', async () => {
    const { id } = await createTask({ dueDate: '2026-01-31' });
    const responses = await Promise.all([
      send('patch', `/tasks/${id}`, { action: 'scheduled' }),
      send('patch', `/tasks/${id}`, { dueDate: null }),
    ]);
    // Whichever comes second would break the rule.
    expect(responses.map(({ status }) => status).sort()).toEqual([200, 400]);
  });
});

describe('completion time', () => {
  const past = new Date('2026-01-01T00:00:00Z');

  it.each(['done', 'not_doing'])('is set by %s', async (status) => {
    const created = await createTask({ status });
    expect(created.completedAt).toEqual(expect.any(String));
    const { id } = await createTask();
    const updated = await update(id, { status });
    expect(updated.completedAt).toEqual(expect.any(String));
  });

  it('is kept while the task stays finished', async () => {
    const { id } = await createTask({ status: 'done' });
    await app.prisma.task.update({
      where: { id },
      data: { completedAt: past },
    });
    const completedAt = past.toISOString();
    for (const input of [
      { status: 'done' },
      { status: 'not_doing' },
      { title: 'Buy tea' },
    ]) {
      expect(await update(id, input)).toMatchObject({ completedAt });
    }
  });

  it.each(['not_started', 'in_progress'])(
    'is cleared by reopening as %s',
    async (status) => {
      const { id } = await createTask({ status: 'done' });
      expect((await update(id, { status })).completedAt).toBeNull();
    },
  );
});

describe("a task's area", () => {
  it('is its own when it has no project', async () => {
    const areaId = await createArea();
    const { id, ...task } = await createTask({ areaId });
    expect(task.areaId).toBe(areaId);
    expect((await update(id, { areaId: null })).areaId).toBeNull();
    expect((await update(id, { areaId })).areaId).toBe(areaId);
  });

  it("follows its project's area", async () => {
    const [home, work] = [await createArea(), await createArea()];
    const projectId = await createProject({ areaId: home });
    const { id, areaId } = await createTask({ projectId });
    expect(areaId).toBe(home);

    await send('patch', `/projects/${projectId}`, { areaId: work }).expect(200);
    expect((await getTask(id)).areaId).toBe(work);
  });

  it('is replaced on joining a project, and removed on leaving', async () => {
    const { id } = await createTask({ areaId: await createArea() });
    const projectId = await createProject();
    expect(await update(id, { projectId })).toMatchObject({
      projectId,
      areaId: null,
    });
    const areaId = await createArea();
    await send('patch', `/projects/${projectId}`, { areaId }).expect(200);
    expect(await update(id, { projectId: null })).toMatchObject({
      projectId: null,
      areaId: null,
    });
  });

  it('can be chosen while leaving a project', async () => {
    const { id } = await createTask({ projectId: await createProject() });
    const input = { projectId: null, areaId: await createArea() };
    expect(await update(id, input)).toMatchObject(input);
  });

  it('cannot be chosen for a task in a project', async () => {
    const projectId = await createProject();
    const areaId = await createArea();
    await expectNotCreated({ projectId, areaId }, 'areaId');
    const inProject = await createTask({ projectId });
    await expectRejected(inProject, { areaId }, 'areaId');
    const loose = await createTask();
    await expectRejected(loose, { projectId, areaId }, 'areaId');
  });
});

describe.each([
  {
    field: 'projectId',
    path: '/projects',
    make: createProject,
    othersId: () => app.others.projects,
  },
  {
    field: 'areaId',
    path: '/areas',
    make: createArea,
    othersId: () => app.others.areas,
  },
])('$field', ({ field, path, make, othersId }) => {
  it.each([
    ['malformed', () => 'nope'],
    ['missing', () => UNKNOWN_ID],
    ["another user's", othersId],
    [
      'archived',
      async () => {
        const id = await make();
        await archive(`${path}/${id}`);
        return id;
      },
    ],
  ])('cannot be one that is %s', async (_, getId) => {
    const input = { [field]: await getId() };
    await expectNotCreated(input, field);
    await expectRejected(await createTask(), input, field);
  });

  it('is unaffected by archiving what it refers to', async () => {
    const id = await make();
    const task = await createTask({ [field]: id });
    await archive(`${path}/${id}`);
    expect(await getTask(task.id)).toEqual(task);

    // Such as when a form sends every field.
    const input = { title: 'Buy tea', [field]: id };
    expect(await update(task.id, input)).toMatchObject(input);
  });
});

it('accepts a task in an active project whose area is archived', async () => {
  const areaId = await createArea();
  const projectId = await createProject({ areaId });
  await archive(`/areas/${areaId}`);
  expect(await createTask({ projectId })).toMatchObject({ projectId, areaId });
});
