import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Prisma } from '../src/generated/prisma/client.js';
import { recurringTaskCreatedEvent } from '../src/recurring-tasks/recurring-task-events.js';
import { taskCreatedEvent } from '../src/tasks/task-events.js';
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

const TITLE = 'Water the plants';

const monthly = {
  repeatFrom: 'schedule',
  repeatEvery: 1,
  repeatUnit: 'month',
  startsOn: new Date('2027-01-27'),
} as const;
const weeklyAfterFinishing = {
  repeatFrom: 'completion',
  repeatEvery: 1,
  repeatUnit: 'week',
  startsOn: new Date('2027-01-04'),
} as const;

/** Adds a recurring task and its first occurrence, whose ID it returns. */
async function repeat(
  fields: Partial<Prisma.RecurringTaskUncheckedCreateInput> = {},
) {
  const { prisma, ownerId: userId } = app;
  const recurring = await prisma.recurringTask.create({
    data: { ...monthly, userId, title: TITLE, ...fields },
  });
  const { title, startsOn: date, projectId, areaId } = recurring;
  const first = await prisma.task.create({
    data: {
      userId,
      title,
      projectId,
      areaId,
      action: 'scheduled',
      dueDate: date,
      recurringTaskId: recurring.id,
      occurrence: 1,
      scheduledOn: date,
    },
  });
  for (const { name, item, data } of [
    recurringTaskCreatedEvent(recurring),
    taskCreatedEvent(first),
  ]) {
    await prisma.event.create({
      data: {
        userId,
        name,
        source: 'system',
        itemType: item?.type,
        itemId: item?.id,
        data: JSON.parse(JSON.stringify(data)) as Prisma.InputJsonObject,
      },
    });
  }
  return { recurringTaskId: recurring.id, id: first.id };
}

/** Changes a recurring task in the database, and records it. */
async function changeRecurring(
  id: string,
  data: Prisma.RecurringTaskUncheckedUpdateInput,
) {
  const { prisma, ownerId: userId } = app;
  const after = await prisma.recurringTask.update({ where: { id }, data });
  const { state } = recurringTaskCreatedEvent(after).data;
  await prisma.event.create({
    data: {
      userId,
      name: 'recurring_task.updated',
      source: 'system',
      itemType: 'recurring_task',
      itemId: id,
      data: JSON.parse(JSON.stringify({ state })) as Prisma.InputJsonObject,
    },
  });
}

const countRows = () =>
  app.prisma.task.count({ where: { userId: app.ownerId } });

describe('worked examples', () => {
  type Example = {
    due: string;
    every?: number;
    from?: typeof monthly | typeof weeklyAfterFinishing;
    snoozedTo?: string;
    finished: string;
    status?: string;
    correctedTo?: string;
    next: string;
    isClose?: boolean;
  };
  it.each<[string, Example]>([
    ['early', { due: '01-27', finished: '01-25', next: '02-27' }],
    ['late', { due: '01-27', finished: '02-03', next: '02-27' }],
    [
      'snoozed',
      {
        due: '01-27',
        snoozedTo: '01-30',
        finished: '01-30',
        next: '02-27',
      },
    ],
    [
      'very late',
      { due: '01-27', finished: '02-26', next: '02-27', isClose: true },
    ],
    ['after missing one', { due: '01-27', finished: '03-01', next: '03-27' }],
    [
      'ticked long after it was done',
      {
        due: '01-27',
        finished: '02-28',
        correctedTo: '01-27',
        next: '02-27',
      },
    ],
    [
      'every 3 months',
      { due: '01-27', every: 3, finished: '02-02', next: '04-27' },
    ],
    [
      'after finishing',
      {
        from: weeklyAfterFinishing,
        due: '01-04',
        finished: '01-07',
        next: '01-14',
      },
    ],
    [
      'after finishing, skipped early',
      {
        from: weeklyAfterFinishing,
        due: '01-04',
        finished: '01-02',
        status: 'not_doing',
        next: '01-11',
      },
    ],
    [
      'after finishing, snoozed and skipped',
      {
        from: weeklyAfterFinishing,
        due: '01-04',
        snoozedTo: '01-25',
        finished: '01-05',
        status: 'not_doing',
        next: '02-01',
      },
    ],
  ])('%s', async (_, example) => {
    const { every = 1, from = monthly, status = 'done', next } = example;
    const { id } = await repeat({ ...from, repeatEvery: every });
    expect((await get(id)).dueDate).toBe(`2027-${example.due}`);
    if (example.snoozedTo) {
      await update(id, { dueDate: `2027-${example.snoozedTo}` });
    }
    await travelTo(`2027-${example.finished}`);
    await update(id, { status });
    if (example.correctedTo) {
      const finishedOn = `2027-${example.correctedTo}`;
      expect(await update(id, { finishedOn })).toMatchObject({ finishedOn });
    }
    const date = `2027-${next}`;
    expect(await getOpen()).toMatchObject({
      dueDate: date,
      action: 'scheduled',
      status: 'not_started',
      recurrence: {
        occurrence: 2,
        scheduledOn: date,
        isCloseToLast: example.isClose ?? false,
      },
    });
  });

  it('skipping one that is too close gives the one after', async () => {
    const { id } = await repeat();
    await travelTo('2027-02-26');
    await finish(id);
    await skip((await getOpen()).id);
    expect(await getOpen()).toMatchObject({
      dueDate: '2027-03-27',
      recurrence: {
        occurrence: 3,
        lastDoneOn: '2027-02-26',
        isCloseToLast: false,
      },
    });
  });

  it('the 31st does not drift', async () => {
    const { id } = await repeat({ startsOn: new Date('2027-01-31') });
    await travelTo('2027-01-31');
    await finish(id);
    const second = await getOpen();
    expect(second.dueDate).toBe('2027-02-28');
    await travelTo('2027-02-28');
    await finish(second.id);
    expect((await getOpen()).dueDate).toBe('2027-03-31');
  });
});

describe('finishing', () => {
  it("copies the recurring task's text and place", async () => {
    const { body } = await send('post', '/areas', { name: 'Home' });
    const areaId = (body as { id: string }).id;
    const fields = { description: 'All of them', priority: 'high', areaId };
    const { id, recurringTaskId } = await repeat(fields as object);
    // Only this one is different.
    await update(id, { title: 'Water the ferns', areaId: null });
    await finish(id);
    expect(await getOpen()).toMatchObject({
      ...fields,
      title: TITLE,
      images: [],
      attachments: [],
      recurrence: {
        recurringTaskId,
        schedule: {
          repeatFrom: 'schedule',
          every: 1,
          unit: 'month',
          startsOn: '2027-01-27',
        },
      },
    });
  });

  it('is done today only if that is the day it was really done', async () => {
    const { id } = await repeat();
    await travelTo('2027-01-28');
    await finish(id);
    const doneToday = async () =>
      (await list('?view=done_today')).map((task) => task.id);
    expect(await doneToday()).toEqual([id]);
    await update(id, { finishedOn: '2027-01-27' });
    expect(await doneToday()).toEqual([]);
  });

  it('fills in today, where the user is', async () => {
    const { id } = await repeat();
    await app.prisma.user.update({
      where: { id: app.ownerId },
      data: { timeZone: 'Pacific/Auckland' },
    });
    vi.setSystemTime(new Date('2027-01-27T12:00:00Z'));
    expect((await finish(id)).finishedOn).toBe('2027-01-28');
  });

  it('twice changes nothing', async () => {
    const { id } = await repeat();
    const finished = await finish(id);
    await travelTo('2027-01-05');
    expect(await finish(id)).toMatchObject({
      finishedOn: finished.finishedOn,
      completedAt: finished.completedAt,
    });
    expect(await countRows()).toBe(2);
  });

  it('can say the day at the same time', async () => {
    const { id } = await repeat();
    await travelTo('2027-02-28');
    await finish(id, { finishedOn: '2027-01-27' });
    expect(await getOpen()).toMatchObject({ dueDate: '2027-02-27' });
  });

  it('as skipped instead of done does not move the next one', async () => {
    const { id } = await repeat(weeklyAfterFinishing);
    await finish(id);
    const next = await getOpen();
    await skip(id);
    expect(await getOpen()).toMatchObject({
      id: next.id,
      dueDate: next.dueDate,
    });
    expect((await get(id)).finishedOn).toBe('2027-01-01');
  });

  it.each(['projects', 'areas'])('works in archived %s', async (kind) => {
    const { body } = await send('post', `/${kind}`, { name: 'Garden' });
    const { id: placeId } = body as { id: string };
    const place = {
      [kind === 'projects' ? 'projectId' : 'areaId']: placeId,
    };
    const { id } = await repeat(place);
    await send('post', `/${kind}/${placeId}/archive`).expect(200);
    await finish(id);
    expect(await getOpen()).toMatchObject(place);
  });

  it('the last one of a stopped task is the end', async () => {
    const { id, recurringTaskId } = await repeat();
    await changeRecurring(recurringTaskId, { archivedAt: new Date() });
    await finish(id);
    expect(await findOpen()).toBeUndefined();
    await reopen(id);
    expect((await getOpen()).id).toBe(id);
    await finish(id);
    expect(await countRows()).toBe(1);
  });
});

describe('undoing', () => {
  it('hides the next one, which returns with its changes', async () => {
    const { id } = await repeat();
    await finish(id);
    const next = await getOpen();
    await update(next.id, {
      title: 'Water the ferns',
      dueDate: '2027-03-05',
      action: 'waiting',
    });

    expect(await reopen(id)).toMatchObject({
      finishedOn: null,
      completedAt: null,
    });
    expect((await getOpen()).id).toBe(id);
    await send('get', `/tasks/${next.id}`).expect(404);

    await travelTo('2027-02-27');
    await finish(id);
    expect(await getOpen()).toMatchObject({
      id: next.id,
      title: 'Water the ferns',
      action: 'waiting',
      dueDate: '2027-03-27',
      recurrence: { scheduledOn: '2027-03-27' },
    });
    expect(await countRows()).toBe(2);
  });

  it('keeps a due date that was removed from the next one', async () => {
    const { id } = await repeat();
    await finish(id);
    const next = await getOpen();
    await update(next.id, { action: 'someday', dueDate: null });
    await reopen(id);
    await finish(id);
    expect(await getOpen()).toMatchObject({ id: next.id, dueDate: null });
  });

  it('is refused once a later one is finished', async () => {
    const { id } = await repeat();
    await finish(id);
    const second = await getOpen();
    await finish(second.id);
    await send('patch', `/tasks/${id}`, { status: 'in_progress' }).expect(409);
    expect((await get(id)).status).toBe('done');
    // The last one still can be.
    await reopen(second.id);
    await reopen(id);
    expect((await getOpen()).id).toBe(id);
  });

  it('is refused while paused', async () => {
    const { id, recurringTaskId } = await repeat();
    await finish(id);
    const next = await getOpen();
    await app.prisma.task.update({
      where: { id: next.id },
      data: { withdrawnAt: new Date() },
    });
    await changeRecurring(recurringTaskId, { pausedAt: new Date() });
    await send('patch', `/tasks/${id}`, { status: 'not_started' }).expect(409);
    // Leaves things as the events say.
    await app.prisma.task.update({
      where: { id: next.id },
      data: { withdrawnAt: null },
    });
  });

  it('is refused if it has stopped with a later one open', async () => {
    const { id, recurringTaskId } = await repeat();
    await finish(id);
    const next = await getOpen();
    await changeRecurring(recurringTaskId, { archivedAt: new Date() });
    await send('patch', `/tasks/${id}`, { status: 'not_started' }).expect(409);
    expect((await getOpen()).id).toBe(next.id);
  });
});

describe('correcting the day', () => {
  it('leaves the next date alone if it was snoozed', async () => {
    const { id } = await repeat(weeklyAfterFinishing);
    await travelTo('2027-01-10');
    await finish(id);
    const next = await getOpen();
    expect(next.dueDate).toBe('2027-01-17');
    await update(next.id, { dueDate: '2027-01-20' });
    await update(id, { finishedOn: '2027-01-08' });
    expect(await getOpen()).toMatchObject({
      dueDate: '2027-01-20',
      recurrence: { scheduledOn: '2027-01-15', lastDoneOn: '2027-01-08' },
    });
  });

  it('of an older one changes only the history', async () => {
    const { id } = await repeat(weeklyAfterFinishing);
    await travelTo('2027-01-10');
    await finish(id);
    const second = await getOpen();
    await finish(second.id);
    const third = await getOpen();
    await update(id, { finishedOn: '2027-01-02' });
    expect(await getOpen()).toMatchObject({
      id: third.id,
      dueDate: third.dueDate,
    });
    expect((await get(second.id)).recurrence?.lastDoneOn).toBe('2027-01-02');
  });

  it.each([
    ['the future', { finishedOn: '2027-01-02', status: 'done' }],
    ['one that is not finished', { finishedOn: '2027-01-01' }],
    [
      'one that this reopens',
      { finishedOn: '2027-01-01', status: 'in_progress' },
    ],
    ['nothing', { finishedOn: null, status: 'done' }],
  ])('refuses %s', async (_, input) => {
    const { id } = await repeat();
    const { body } = await send('patch', `/tasks/${id}`, input).expect(400);
    expect(body).toMatchObject({ fields: [{ field: 'finishedOn' }] });
    expect(await countRows()).toBe(1);
  });

  it('refuses an ordinary task', async () => {
    const { body } = await send('post', '/tasks', { title: 'Buy tea' });
    const { id } = body as Task;
    const input = { status: 'done', finishedOn: '2027-01-01' };
    await send('patch', `/tasks/${id}`, input).expect(400);
    expect(await finish(id)).toMatchObject({
      finishedOn: null,
      recurrence: null,
    });
  });
});

describe('archiving', () => {
  it('skips the open one, and restoring opens it again', async () => {
    const { id } = await repeat();
    const archived = await act(id, 'archive');
    expect(archived).toMatchObject({
      status: 'not_doing',
      finishedOn: '2027-01-01',
      completedAt: archived.archivedAt,
    });
    const next = await getOpen();
    expect(next.recurrence?.occurrence).toBe(2);
    // Trying again changes nothing.
    expect(await act(id, 'archive')).toEqual(archived);

    expect(await act(id, 'restore')).toMatchObject({
      status: 'not_started',
      finishedOn: null,
      archivedAt: null,
    });
    expect((await getOpen()).id).toBe(id);
    const events = await app.prisma.event.findMany({
      where: { itemId: id },
      orderBy: { id: 'asc' },
    });
    expect(events.map(({ name }) => name)).toEqual([
      'task.created',
      'task.updated',
      'task.archived',
      'task.restored',
      'task.updated',
    ]);
  });

  it('a finished one only puts it away', async () => {
    const { id } = await repeat();
    await skip(id);
    const next = await getOpen();
    vi.setSystemTime(new Date('2027-01-01T12:00:01Z'));
    await act(id, 'archive');
    expect(await act(id, 'restore')).toMatchObject({ status: 'not_doing' });
    expect((await getOpen()).id).toBe(next.id);
  });

  it('can only be put back if a later one is finished', async () => {
    const { id } = await repeat();
    await act(id, 'archive');
    await finish((await getOpen()).id);
    expect(await act(id, 'restore')).toMatchObject({
      status: 'not_doing',
      archivedAt: null,
      finishedOn: '2027-01-01',
    });
  });

  it('is undone by reopening', async () => {
    const { id } = await repeat();
    await finish(id);
    await act(id, 'archive');
    expect(await reopen(id)).toMatchObject({ archivedAt: null });
    expect(await list('?view=scheduled')).toMatchObject([{ id }]);
  });
});

describe('simultaneous requests', () => {
  it('that finish the same task create one more', async () => {
    const { id } = await repeat();
    await Promise.all([finish(id), finish(id), act(id, 'archive')]);
    expect(await countRows()).toBe(2);
    expect((await getOpen()).recurrence?.occurrence).toBe(2);
  });

  it('that finish and undo leave one open', async () => {
    const { id } = await repeat();
    await finish(id);
    const next = await getOpen();
    await Promise.all([
      send('patch', `/tasks/${id}`, { status: 'not_started' }),
      send('patch', `/tasks/${next.id}`, { status: 'done' }),
    ]);
    await getOpen();
  });

  it('notice a task that is made recurring in between', async () => {
    const { prisma, ownerId: userId } = app;
    const { body } = await send('post', '/tasks', {
      title: TITLE,
      dueDate: '2027-01-27',
    });
    const { id } = body as Task;
    const date = new Date('2027-01-27');
    let finishing: Promise<Task> | undefined;
    await prisma.$transaction(async (db) => {
      await db.$queryRaw`SELECT 1 FROM tasks WHERE id = ${id}::uuid FOR UPDATE`;
      finishing = finish(id);
      // Until it waits for this one.
      await vi.waitFor(async () => {
        const [row] = await prisma.$queryRaw<{ waiting: number }[]>`
          SELECT count(*)::int AS waiting FROM pg_stat_activity
          WHERE datname = current_database() AND wait_event_type = 'Lock'`;
        expect(row?.waiting).toBe(1);
      });
      const recurring = await db.recurringTask.create({
        data: { ...monthly, userId, title: TITLE },
      });
      const { data } = recurringTaskCreatedEvent(recurring);
      await db.event.create({
        data: {
          userId,
          name: 'recurring_task.created',
          source: 'system',
          itemType: 'recurring_task',
          itemId: recurring.id,
          data: JSON.parse(JSON.stringify(data)) as Prisma.InputJsonObject,
        },
      });
      await db.task.update({
        where: { id },
        data: {
          recurringTaskId: recurring.id,
          occurrence: 1,
          scheduledOn: date,
        },
      });
    });
    expect(await finishing).toMatchObject({ finishedOn: '2027-01-01' });
    expect((await getOpen()).dueDate).toBe('2027-02-27');
  });
});

describe('a hidden occurrence', () => {
  let id: string;

  beforeEach(async () => {
    const first = await repeat();
    await finish(first.id);
    ({ id } = await getOpen());
    await update(id, { title: 'Hidden ferns' });
    await reopen(first.id);
  });

  it('is in no list or search', async () => {
    const views = [
      '',
      ...['next', 'scheduled', 'completed', 'archived', 'active'].map(
        (view) => `?view=${view}`,
      ),
      '?limit=1&offset=1',
    ];
    for (const query of views) {
      expect((await list(query)).map((task) => task.id)).not.toContain(id);
    }
    const { body } = await send('get', '/tasks?limit=1').expect(200);
    expect(body).toMatchObject({ total: 1 });
    const found = await send('post', '/search', { text: 'Hidden ferns' });
    expect(found.body).toMatchObject({ total: 0 });
  });

  it('cannot be read or changed', async () => {
    await send('get', `/tasks/${id}`).expect(404);
    await send('patch', `/tasks/${id}`, { title: 'A' }).expect(404);
    await send('post', `/tasks/${id}/archive`).expect(404);
    await send('post', `/tasks/${id}/restore`).expect(404);
  });

  it('has no images', async () => {
    const image = await app.prisma.image.create({
      data: {
        id: randomUUID(),
        userId: app.ownerId,
        taskId: id,
        fileKey: randomUUID(),
        width: 1,
        height: 1,
        sizeBytes: 1,
      },
    });
    const query = `?itemType=task&itemId=${id}`;
    await send('get', `/images/links${query}`).expect(404);
    await send('delete', `/images/${image.id}`).expect(404);
    for (const imageId of [image.id, UNKNOWN_ID]) {
      await app
        .sendSignedOut('put', `/images/${imageId}${query}`)
        .auth(app.token, { type: 'bearer' })
        .attach('file', Buffer.from('x'), 'a.png')
        .expect(404);
    }
    await app.prisma.image.delete({ where: { id: image.id } });
  });

  it('has no attachments', async () => {
    const attachment = await app.prisma.attachment.create({
      data: {
        id: randomUUID(),
        userId: app.ownerId,
        taskId: id,
        fileKey: randomUUID(),
        name: 'manual.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 1,
      },
    });
    await send('get', `/attachments/${attachment.id}/link`).expect(404);
    await send('get', `/attachments/${attachment.id}/open`).expect(404);
    await send('delete', `/attachments/${attachment.id}`).expect(404);
    for (const attachmentId of [attachment.id, UNKNOWN_ID]) {
      await app
        .sendSignedOut(
          'put',
          `/attachments/${attachmentId}?itemType=task&itemId=${id}`,
        )
        .auth(app.token, { type: 'bearer' })
        .field('name', 'manual.pdf')
        .attach('file', Buffer.from('%PDF-1.7'), 'manual.pdf')
        .expect(404);
    }
    await app.prisma.attachment.delete({ where: { id: attachment.id } });
  });
});

it('has the same details in a list as on its own', async () => {
  const { id } = await repeat();
  await travelTo('2027-02-26');
  await finish(id);
  await send('post', '/tasks', { title: 'Buy tea' }).expect(201);
  const tasks = await list();
  expect(tasks).toHaveLength(3);
  for (const task of tasks) expect(await get(task.id)).toEqual(task);
});

it('does not log what the user wrote when the database refuses', async () => {
  const { id } = await repeat({ title: 'Private title' });
  // Makes the next occurrence break a check, which should never happen.
  await app.prisma.$executeRaw`
    ALTER TABLE tasks ADD CONSTRAINT broken CHECK (occurrence < 2)`;
  const log = vi.spyOn(Logger.prototype, 'error').mockReturnValue(undefined);
  try {
    await send('patch', `/tasks/${id}`, { status: 'done' }).expect(500);
    const logged = JSON.stringify(log.mock.calls);
    expect(logged).toContain('broken');
    expect(logged).not.toContain('Private title');
  } finally {
    log.mockRestore();
    await app.prisma.$executeRaw`ALTER TABLE tasks DROP CONSTRAINT broken`;
  }
  // Neither is saved.
  expect((await getOpen()).id).toBe(id);
});
