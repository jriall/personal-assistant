import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import type { RecurringTask } from '../src/recurring-tasks/recurring-task.dto.js';
import type { Task } from '../src/tasks/task.dto.js';
import { useRecurringApp } from './recurring-app.js';
import { UNKNOWN_ID } from './signed-in-app.js';

const {
  app,
  travelTo,
  update,
  list,
  get,
  act,
  finish,
  skip,
  reopen,
  findOpen,
  getOpen,
} = useRecurringApp();
const { send } = app;

const monthly = {
  repeatFrom: 'schedule',
  every: 1,
  unit: 'month',
  startsOn: '2027-01-27',
};
const weeklyAfterFinishing = {
  repeatFrom: 'completion',
  every: 1,
  unit: 'week',
  startsOn: '2027-01-04',
};

async function repeat(input: object = {}) {
  const { body } = await send('post', '/recurring-tasks', {
    id: randomUUID(),
    title: 'Water the plants',
    schedule: monthly,
    ...input,
  }).expect(201);
  return body as RecurringTask;
}
async function getRecurring(id: string) {
  const { body } = await send('get', `/recurring-tasks/${id}`).expect(200);
  return body as RecurringTask;
}
async function change(id: string, input: object) {
  const path = `/recurring-tasks/${id}`;
  const { body } = await send('patch', path, input).expect(200);
  return body as RecurringTask;
}
type Action = 'pause' | 'resume' | 'archive' | 'restore';
async function run(id: string, action: Action, input?: object) {
  const path = `/recurring-tasks/${id}/${action}`;
  const { body } = await send('post', path, input).expect(200);
  return body as RecurringTask;
}
async function preview(query: object) {
  const text = new URLSearchParams(query as Record<string, string>).toString();
  const { body } = await send('get', `/recurring-tasks/dates?${text}`);
  return (body as { dates: string[] }).dates;
}
async function createTask(input: object = {}) {
  const { body } = await send('post', '/tasks', {
    title: 'Water the plants',
    ...input,
  }).expect(201);
  return body as Task;
}
async function createPlace(path: 'projects' | 'areas', input: object = {}) {
  const fields = { name: 'Garden', ...input };
  const { body } = await send('post', `/${path}`, fields).expect(201);
  return (body as { id: string }).id;
}
const eventNames = async (itemId: string) =>
  (
    await app.prisma.event.findMany({
      where: { itemId },
      orderBy: { id: 'asc' },
    })
  ).map(({ name }) => name);

describe('creating', () => {
  it('also creates the first task', async () => {
    const areaId = await createPlace('areas');
    const fields = {
      title: 'Water the ferns',
      description: 'All of them',
      priority: 'high',
      areaId,
    };
    const recurring = await repeat(fields);
    const open = await getOpen();
    expect(recurring).toMatchObject({
      ...fields,
      projectId: null,
      schedule: monthly,
      upcoming: {
        taskId: open.id,
        dueDate: '2027-01-27',
        scheduledOn: '2027-01-27',
        action: 'scheduled',
        isCloseToLast: false,
        nextIfSkipped: '2027-02-27',
      },
      resumesOn: null,
      lastDoneOn: null,
      pausedAt: null,
      archivedAt: null,
    });
    expect(open).toMatchObject({
      ...fields,
      dueDate: '2027-01-27',
      action: 'scheduled',
      status: 'not_started',
      recurrence: { recurringTaskId: recurring.id, occurrence: 1 },
    });
    expect(await getRecurring(recurring.id)).toEqual(recurring);
    expect(await eventNames(recurring.id)).toEqual(['recurring_task.created']);
    expect(await eventNames(open.id)).toEqual(['task.created']);
  });

  it("uses its project's area", async () => {
    const areaId = await createPlace('areas');
    const projectId = await createPlace('projects', { areaId });
    expect(await repeat({ projectId })).toMatchObject({ projectId, areaId });
  });

  it('twice with the same ID returns the first', async () => {
    const id = randomUUID();
    const [first, second] = await Promise.all([
      repeat({ id }),
      repeat({ id, title: 'Another' }),
    ]);
    expect(first).toEqual(second);
    expect(await repeat({ id })).toEqual(first);
    expect(await list()).toHaveLength(1);
  });

  it.each([
    ['title', { title: undefined }],
    ['title', { title: ' ' }],
    ['id', { id: 'a' }],
    ['schedule', { schedule: undefined }],
    ['schedule', { schedule: [] }],
    ['schedule.every', { schedule: { ...monthly, every: 0 } }],
    ['schedule.every', { schedule: { ...monthly, every: 366 } }],
    ['schedule.every', { schedule: { ...monthly, every: '1' } }],
    ['schedule.unit', { schedule: { ...monthly, unit: 'hour' } }],
    ['schedule.startsOn', { schedule: { ...monthly, startsOn: undefined } }],
    ['schedule.startsOn', { schedule: { ...monthly, startsOn: '2027-02-30' } }],
    ['projectId', { projectId: UNKNOWN_ID }],
    ['areaId', { projectId: UNKNOWN_ID, areaId: UNKNOWN_ID }],
  ])('refuses a wrong %s', async (field, input) => {
    const { body } = await send('post', '/recurring-tasks', {
      id: randomUUID(),
      title: 'Water the plants',
      schedule: monthly,
      ...input,
    }).expect(400);
    expect(body).toMatchObject({ fields: [{ field }] });
    expect(await list()).toEqual([]);
  });
});

describe('making a task repeat', () => {
  const convert = (taskId: string, input: object = {}) =>
    send('post', '/recurring-tasks', {
      id: randomUUID(),
      taskId,
      schedule: monthly,
      ...input,
    });

  it('keeps the task, and moves it to its first date', async () => {
    const projectId = await createPlace('projects');
    const text = { description: 'All of them', priority: 'low', projectId };
    const task = await createTask({ ...text, status: 'in_progress' });
    await send('post', `/projects/${projectId}/archive`).expect(200);
    const { body } = await convert(task.id).expect(201);
    expect(body).toMatchObject({
      ...text,
      title: task.title,
      upcoming: { taskId: task.id, dueDate: '2027-01-27' },
    });
    expect(await getOpen()).toMatchObject({
      ...text,
      id: task.id,
      status: 'in_progress',
      action: 'scheduled',
      dueDate: '2027-01-27',
      recurrence: { occurrence: 1, scheduledOn: '2027-01-27' },
    });
    expect(await eventNames(task.id)).toEqual(['task.created', 'task.updated']);
  });

  it('leaves it in Waiting', async () => {
    const { id } = await createTask({ action: 'waiting' });
    await convert(id).expect(201);
    expect(await get(id)).toMatchObject({
      action: 'waiting',
      dueDate: '2027-01-27',
    });
  });

  it('twice with the same ID returns the first', async () => {
    const task = await createTask();
    const id = randomUUID();
    const responses = await Promise.all([
      convert(task.id, { id }),
      convert(task.id, { id }),
    ]);
    expect(responses.map(({ status }) => status)).toEqual([201, 201]);
    expect(responses[0]?.body).toEqual(responses[1]?.body);
  });

  it('refuses a task that cannot repeat', async () => {
    const finished = await createTask({ status: 'done' });
    const archived = await createTask();
    await act(archived.id, 'archive');
    const recurring = await repeat();
    const ids = [
      finished.id,
      archived.id,
      recurring.upcoming?.taskId ?? '',
      app.others.tasks,
      UNKNOWN_ID,
    ];
    for (const id of ids) {
      const { body } = await convert(id).expect(400);
      expect(body).toMatchObject({ fields: [{ field: 'taskId' }] });
    }
    expect(await app.prisma.recurringTask.count()).toBe(1);
  });

  it('refuses text of its own', async () => {
    const { id } = await createTask();
    const { body } = await convert(id, { title: 'Another' }).expect(400);
    expect(body).toMatchObject({ fields: [{ field: 'title' }] });
  });

  it('takes turns with finishing it', async () => {
    const { id } = await createTask();
    const [converted, finished] = await Promise.all([
      convert(id),
      send('patch', `/tasks/${id}`, { status: 'done' }),
    ]);
    expect(finished.status).toBe(200);
    // Whichever was first decides whether there is a next one.
    if (converted.status === 201) {
      expect((await getOpen()).recurrence?.occurrence).toBe(2);
    } else {
      expect(converted.status).toBe(400);
      expect(await findOpen()).toBeUndefined();
    }
  });
});

describe('listing', () => {
  it('puts the next due first, and paused ones last', async () => {
    const start = (title: string, startsOn: string) =>
      repeat({ title, schedule: { ...monthly, startsOn } });
    const paused = await start('Paused', '2027-01-01');
    await run(paused.id, 'pause');
    await start('Later', '2027-02-01');
    const soon = await start('Soon', '2027-01-02');
    const stopped = await start('Stopped', '2027-01-01');
    await run(stopped.id, 'archive');
    const titles = async (query: string) => {
      const { body } = await send('get', `/recurring-tasks${query}`);
      const { items, total } = body as {
        items: RecurringTask[];
        total: number;
      };
      return [total, ...items.map(({ title }) => title)];
    };
    expect(await titles('?view=active')).toEqual([
      3,
      'Soon',
      'Later',
      'Paused',
    ]);
    expect(await titles('?view=archived')).toEqual([1, 'Stopped']);
    expect(await titles('?view=active&limit=1&offset=1')).toEqual([3, 'Later']);
    expect((await titles(''))[0]).toBe(4);
    // The same details as on its own.
    const { body } = await send('get', '/recurring-tasks?limit=2&offset=1');
    const { items } = body as { items: RecurringTask[] };
    expect(items[0]).toEqual(await getRecurring(soon.id));
  });

  it('shows its history, latest first', async () => {
    const { id } = await repeat();
    await repeat({ title: 'Another' });
    const { upcoming } = await getRecurring(id);
    await finish(upcoming?.taskId ?? '');
    const second = (await getRecurring(id)).upcoming?.taskId ?? '';
    await act(second, 'archive');
    const history = async (query = '') =>
      (await list(`?recurringTaskId=${id}${query}`)).map(
        ({ recurrence }) => recurrence?.occurrence,
      );
    expect(await history()).toEqual([3, 2, 1]);
    expect(await history('&limit=1&offset=1')).toEqual([2]);
    expect(await history('&status=done')).toEqual([1]);
  });

  it('says when it was last done, not skipped', async () => {
    const { id } = await repeat();
    await travelTo('2027-01-27');
    await finish((await getOpen()).id);
    await travelTo('2027-02-20');
    await skip((await getOpen()).id);
    expect(await getRecurring(id)).toMatchObject({
      lastDoneOn: '2027-01-27',
      upcoming: { dueDate: '2027-03-27', nextIfSkipped: '2027-04-27' },
    });
  });

  it('warns when the next is close, and says what skipping gives', async () => {
    const { id } = await repeat();
    await travelTo('2027-02-26');
    await finish((await getOpen()).id);
    expect((await getRecurring(id)).upcoming).toMatchObject({
      dueDate: '2027-02-27',
      isCloseToLast: true,
      nextIfSkipped: '2027-03-27',
    });
  });
});

describe('editing', () => {
  it('changes the upcoming task, but not what was changed on it', async () => {
    const { id } = await repeat({ description: 'All of them' });
    const first = await getOpen();
    await finish(first.id);
    const open = await getOpen();
    await update(open.id, { title: 'Only the ferns', priority: 'low' });
    const areaId = await createPlace('areas');
    const changes = {
      title: 'Water everything',
      description: 'Twice',
      priority: 'high',
      areaId,
    };
    expect(await change(id, changes)).toMatchObject(changes);
    expect(await get(open.id)).toMatchObject({
      title: 'Only the ferns',
      description: 'Twice',
      priority: 'low',
      areaId,
      dueDate: '2027-02-27',
    });
    // The history stays as it was.
    expect(await get(first.id)).toMatchObject({
      title: 'Water the plants',
      description: 'All of them',
      areaId: null,
    });
    await finish(open.id);
    expect(await getOpen()).toMatchObject(changes);
  });

  it('also changes a hidden task, which undoing left', async () => {
    const { id } = await repeat();
    const { id: firstId } = await getOpen();
    await finish(firstId);
    await reopen(firstId);
    await change(id, { title: 'Water everything' });
    expect((await getOpen()).title).toBe('Water everything');
    await finish(firstId);
    expect((await getOpen()).title).toBe('Water everything');
  });

  it('counts the project and area as one field', async () => {
    const [home, work] = [
      await createPlace('areas'),
      await createPlace('areas'),
    ];
    const projectId = await createPlace('projects');
    const { id } = await repeat({ areaId: home });
    const open = await getOpen();
    await change(id, { projectId });
    expect(await get(open.id)).toMatchObject({ projectId, areaId: null });
    await update(open.id, { projectId: null, areaId: work });
    await change(id, { projectId: null, areaId: home });
    expect(await get(open.id)).toMatchObject({ projectId: null, areaId: work });
  });

  it('records nothing if nothing changes', async () => {
    const { id, schedule } = await repeat();
    await update((await getOpen()).id, { dueDate: '2027-01-30' });
    await change(id, { title: 'Water the plants', schedule });
    expect(await eventNames(id)).toEqual(['recurring_task.created']);
    expect((await getOpen()).dueDate).toBe('2027-01-30');
  });

  it.each([
    ['title', { title: null }],
    ['schedule', { schedule: null }],
    ['schedule.every', { schedule: { every: null } }],
    ['schedule.startsOn', { schedule: { startsOn: '27 January' } }],
    ['areaId', { projectId: UNKNOWN_ID, areaId: UNKNOWN_ID }],
  ])('refuses a wrong %s', async (field, input) => {
    const { id } = await repeat();
    const path = `/recurring-tasks/${id}`;
    const { body } = await send('patch', path, input).expect(400);
    expect(body).toMatchObject({ fields: [{ field }] });
  });
});

describe('changing the schedule', () => {
  /** Checks that the preview says what then happens. */
  async function reschedule(id: string, schedule: object) {
    const dates = await preview({ recurringTaskId: id, ...schedule });
    const changed = await change(id, { schedule });
    const first = changed.upcoming ?? { scheduledOn: changed.resumesOn };
    expect(first.scheduledOn).toBe(dates[0]);
    return changed;
  }

  it('moves the upcoming task to the new pattern', async () => {
    const { id } = await repeat();
    await travelTo('2027-06-27');
    await finish((await getOpen()).id);
    await travelTo('2027-07-01');
    const { schedule } = await reschedule(id, { startsOn: '2027-01-15' });
    expect(schedule).toEqual({ ...monthly, startsOn: '2027-01-15' });
    expect((await getOpen()).dueDate).toBe('2027-07-15');
  });

  it('moves it even if it was snoozed', async () => {
    const { id } = await repeat();
    const open = await getOpen();
    await update(open.id, { dueDate: '2027-02-10' });
    await reschedule(id, { startsOn: '2027-01-20' });
    expect(await getOpen()).toMatchObject({
      id: open.id,
      dueDate: '2027-01-20',
      recurrence: { scheduledOn: '2027-01-20' },
    });
  });

  it('leaves out a due date that was removed', async () => {
    const { id } = await repeat();
    const open = await getOpen();
    await update(open.id, { action: 'someday', dueDate: null });
    await reschedule(id, { startsOn: '2027-01-20' });
    expect(await getOpen()).toMatchObject({
      dueDate: null,
      recurrence: { scheduledOn: '2027-01-20' },
    });
  });

  it('can leave an overdue one in the past', async () => {
    const { id } = await repeat();
    await travelTo('2027-01-28');
    await reschedule(id, { startsOn: '2027-01-20' });
    expect((await getOpen()).dueDate).toBe('2027-01-20');
  });

  it('works while paused', async () => {
    const { id } = await repeat({ schedule: weeklyAfterFinishing });
    await run(id, 'pause');
    const changed = await reschedule(id, { startsOn: '2027-01-15' });
    expect(changed).toMatchObject({ upcoming: null, resumesOn: '2027-01-15' });
    await run(id, 'resume');
    expect((await getOpen()).dueDate).toBe('2027-01-15');
  });

  it('counts from the last finish when that is chosen', async () => {
    const { id } = await repeat();
    await travelTo('2027-01-27');
    await finish((await getOpen()).id);
    await reschedule(id, { repeatFrom: 'completion', every: 10, unit: 'day' });
    expect((await getOpen()).dueDate).toBe('2027-02-06');
  });

  it('starts set dates from the current date, unless given one', async () => {
    const { id } = await repeat({ schedule: weeklyAfterFinishing });
    await travelTo('2027-01-06');
    await finish((await getOpen()).id);
    const open = await getOpen();
    expect(open.dueDate).toBe('2027-01-13');
    await update(open.id, { dueDate: '2027-01-15' });
    const { schedule } = await reschedule(id, { repeatFrom: 'schedule' });
    expect(schedule.startsOn).toBe('2027-01-13');
    expect((await getOpen()).dueDate).toBe('2027-01-13');
  });

  it('changes the last one of a stopped task', async () => {
    const { id } = await repeat();
    await run(id, 'archive');
    await reschedule(id, { startsOn: '2027-01-20' });
    expect((await getOpen()).dueDate).toBe('2027-01-20');
    await finish((await getOpen()).id);
    await change(id, { schedule: { startsOn: '2027-01-21' } });
    expect(await findOpen()).toBeUndefined();
  });
});

describe('previewing dates', () => {
  it('gives the next few, starting with the first', async () => {
    expect(await preview({ ...monthly, startsOn: '2027-01-31' })).toEqual([
      '2027-01-31',
      '2027-02-28',
      '2027-03-31',
    ]);
    expect(await preview(weeklyAfterFinishing)).toEqual(['2027-01-04']);
  });

  it('shows the dates as they are if nothing changes', async () => {
    const { id } = await repeat();
    await update((await getOpen()).id, { dueDate: '2027-01-30' });
    const dates = ['2027-01-30', '2027-02-27', '2027-03-27'];
    expect(await preview({ recurringTaskId: id })).toEqual(dates);
    expect((await getOpen()).dueDate).toBe('2027-01-30');
  });

  it.each([
    ['', ['repeatFrom', 'every', 'unit', 'startsOn']],
    ['?repeatFrom=schedule&unit=day&startsOn=2027-01-01', ['every']],
    ['?repeatFrom=schedule&unit=day&startsOn=2027-01-01&every=x', ['every']],
  ])('needs a whole schedule: %s', async (query, fields) => {
    const path = `/recurring-tasks/dates${query}`;
    const { body } = await send('get', path).expect(400);
    const found = (body as { fields: { field: string }[] }).fields;
    expect(found.map(({ field }) => field)).toEqual(fields);
  });
});

describe('pausing', () => {
  it('hides the task until it is resumed', async () => {
    const { id } = await repeat();
    const open = await getOpen();
    const paused = await run(id, 'pause');
    expect(paused).toMatchObject({
      upcoming: null,
      resumesOn: '2027-01-27',
      pausedAt: expect.any(String) as string,
    });
    expect(await list()).toEqual([]);
    expect(await run(id, 'pause')).toEqual(paused);

    const resumed = await run(id, 'resume');
    expect(resumed).toMatchObject({
      pausedAt: null,
      upcoming: { taskId: open.id, dueDate: '2027-01-27' },
    });
    expect(await run(id, 'resume', { dueDate: '2027-05-01' })).toEqual(resumed);
    expect(await eventNames(id)).toEqual([
      'recurring_task.created',
      'recurring_task.paused',
      'recurring_task.resumed',
    ]);
  });

  it('suggests the next set date, and keeps to the pattern', async () => {
    const { id } = await repeat();
    await run(id, 'pause');
    await travelTo('2027-02-05');
    expect((await getRecurring(id)).resumesOn).toBe('2027-02-27');
    const { upcoming } = await run(id, 'resume', { dueDate: '2027-02-05' });
    expect(upcoming).toMatchObject({
      dueDate: '2027-02-05',
      scheduledOn: '2027-01-27',
    });
    await finish((await getOpen()).id);
    expect((await getOpen()).dueDate).toBe('2027-02-27');
  });

  it('suggests today for one that repeats after finishing', async () => {
    const { id } = await repeat({ schedule: weeklyAfterFinishing });
    await run(id, 'pause');
    await travelTo('2027-02-05');
    expect((await getRecurring(id)).resumesOn).toBe('2027-02-05');
    const { upcoming } = await run(id, 'resume', { dueDate: '2027-02-09' });
    expect(upcoming).toMatchObject({
      dueDate: '2027-02-09',
      scheduledOn: '2027-02-09',
    });
  });

  it('gives a date to a task that had none', async () => {
    const { id } = await repeat();
    await update((await getOpen()).id, { action: 'someday', dueDate: null });
    await run(id, 'pause');
    await run(id, 'resume');
    expect(await getOpen()).toMatchObject({
      action: 'someday',
      dueDate: '2027-01-27',
    });
  });

  it('is refused once it has stopped', async () => {
    const { id } = await repeat();
    await run(id, 'archive');
    for (const action of ['pause', 'resume']) {
      await send('post', `/recurring-tasks/${id}/${action}`).expect(409);
    }
  });

  it('takes turns with finishing the task', async () => {
    const { id } = await repeat();
    const open = await getOpen();
    await Promise.all([
      run(id, 'pause'),
      send('patch', `/tasks/${open.id}`, { status: 'done' }),
    ]);
    expect(await findOpen()).toBeUndefined();
    await run(id, 'resume');
    await getOpen();
  });
});

describe('stopping', () => {
  it('leaves the last task open, with nothing after it', async () => {
    const { id } = await repeat();
    const open = await getOpen();
    const stopped = await run(id, 'archive');
    expect(stopped).toMatchObject({
      archivedAt: expect.any(String) as string,
      upcoming: { taskId: open.id, nextIfSkipped: null },
      resumesOn: null,
    });
    expect(await run(id, 'archive', { archiveCurrent: true })).toEqual(stopped);
    await finish(open.id);
    expect(await findOpen()).toBeUndefined();
    await reopen(open.id);
    expect((await getOpen()).id).toBe(open.id);
  });

  it('can archive the last task too', async () => {
    const { id } = await repeat();
    const open = await getOpen();
    await run(id, 'archive', { archiveCurrent: true });
    const archived = await get(open.id);
    expect(archived).toMatchObject({
      status: 'not_doing',
      completedAt: archived.archivedAt,
    });
    expect(await findOpen()).toBeUndefined();
    // Restoring the task does not make it repeat again.
    await act(open.id, 'restore');
    expect((await getOpen()).id).toBe(open.id);
    expect((await getRecurring(id)).archivedAt).not.toBeNull();
  });

  // Both apps do this for Undo.
  it('is as before when its last task is reopened, then it is restored', async () => {
    const { id } = await repeat();
    const open = await getOpen();
    await update(open.id, { status: 'in_progress', dueDate: '2027-02-03' });
    const [recurring, task] = [await getRecurring(id), await get(open.id)];
    await run(id, 'archive', { archiveCurrent: true });

    await update(open.id, { status: 'in_progress' });
    await run(id, 'restore');
    expect(await getRecurring(id)).toEqual({
      ...recurring,
      updatedAt: expect.any(String) as string,
    });
    expect(await get(open.id)).toEqual({
      ...task,
      updatedAt: expect.any(String) as string,
    });
    // Nothing else was created.
    expect((await getOpen()).id).toBe(open.id);
  });

  it('keeps an open task, with its dates, when restored', async () => {
    const { id } = await repeat();
    const open = await getOpen();
    await update(open.id, { dueDate: '2027-02-03' });
    await run(id, 'archive');
    const restored = await run(id, 'restore', { dueDate: '2027-05-01' });
    expect(restored).toMatchObject({
      archivedAt: null,
      upcoming: { taskId: open.id, dueDate: '2027-02-03' },
    });
    expect(await run(id, 'restore')).toEqual(restored);
    await finish(open.id);
    await getOpen();
  });

  it.each([
    [undefined, '2027-04-27', '2027-04-27'],
    ['2027-04-10', '2027-04-10', '2027-03-27'],
  ])(
    'creates the next when restored, on %s',
    async (chosen, dueDate, scheduledOn) => {
      const { id } = await repeat();
      await run(id, 'archive');
      await finish((await getOpen()).id);
      await travelTo('2027-04-02');
      expect((await getRecurring(id)).resumesOn).toBe('2027-04-27');
      const input = chosen ? { dueDate: chosen } : undefined;
      expect((await run(id, 'restore', input)).upcoming).toMatchObject({
        dueDate,
        scheduledOn,
      });
      expect((await getOpen()).recurrence?.occurrence).toBe(2);
    },
  );

  it('one that is paused leaves it paused when restored', async () => {
    const { id } = await repeat();
    await run(id, 'pause');
    await run(id, 'archive', { archiveCurrent: true });
    expect(await run(id, 'restore')).toMatchObject({
      pausedAt: expect.any(String) as string,
      upcoming: null,
    });
    expect(await findOpen()).toBeUndefined();
    await run(id, 'resume');
    expect((await getOpen()).recurrence?.occurrence).toBe(1);
  });
});

describe("another user's recurring task", () => {
  let id: string;

  beforeEach(async () => {
    const { userId } = await app.prisma.task.findUniqueOrThrow({
      where: { id: app.others.tasks },
    });
    const recurring = await app.prisma.recurringTask.create({
      data: {
        userId,
        title: 'Private',
        repeatFrom: 'schedule',
        repeatEvery: 1,
        repeatUnit: 'week',
        startsOn: new Date('2027-01-01'),
      },
    });
    ({ id } = recurring);
  });

  it('is not found', async () => {
    const path = `/recurring-tasks/${id}`;
    await send('get', path).expect(404);
    await send('patch', path, { title: 'A' }).expect(404);
    for (const action of ['pause', 'resume', 'archive', 'restore']) {
      await send('post', `${path}/${action}`).expect(404);
    }
    await send('get', `/recurring-tasks/dates?recurringTaskId=${id}`).expect(
      404,
    );
    const { body } = await send('get', '/recurring-tasks').expect(200);
    expect(body).toEqual({ items: [], total: 0 });
  });

  it('keeps its ID', async () => {
    const input = { id, title: 'A', schedule: monthly };
    const { body } = await send('post', '/recurring-tasks', input).expect(409);
    expect(JSON.stringify(body)).not.toContain('Private');
    expect(await list()).toEqual([]);
  });
});

it.each([
  ['get', ''],
  ['post', ''],
  ['get', '/dates'],
  ['patch', `/${UNKNOWN_ID}`],
  ['post', `/${UNKNOWN_ID}/pause`],
] as const)(
  'requires sign-in to %s /recurring-tasks%s',
  async (method, path) => {
    await app.sendSignedOut(method, `/recurring-tasks${path}`).expect(401);
  },
);
