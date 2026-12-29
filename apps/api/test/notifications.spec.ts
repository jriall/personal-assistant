import { Logger } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Task } from '../src/tasks/task.dto.js';
import type { Birthday } from '../src/birthdays/birthday.dto.js';
import { EventsService } from '../src/events/events.service.js';
import type { NotificationList } from '../src/notifications/notification.dto.js';
import { TYPES } from '../src/notifications/notification-types.js';
import { NotificationsService } from '../src/notifications/notifications.service.js';
import { runAsSystem } from '../src/request-context/request-context.js';
import { UNKNOWN_ID, useSignedInApp } from './signed-in-app.js';

const app = useSignedInApp();
const { send } = app;

/** Changes what the time is, without signing anyone out. */
async function travelTo(now: string) {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(now) });
  await app.prisma.session.updateMany({
    data: { expiresAt: new Date('2100-01-01T00:00:00Z') },
  });
}

beforeEach(() => travelTo('2027-05-03T12:00:00Z'));

// The view works out a notification's state in SQL, so this also checks that it
// agrees with the service.
afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  const mismatches = await app.prisma.$queryRaw`
    SELECT m.* FROM event_mismatches m
    JOIN notifications n ON n.id = m.item_id
    WHERE n.user_id = ${app.ownerId}::uuid AND n.type LIKE 'birthday%'`;
  expect(mismatches).toEqual([]);
});

const check = () => runAsSystem(() => app.find(NotificationsService).check());

const addBirthday = async (input: object) =>
  (await send('post', '/birthdays', { name: 'Ada', ...input }).expect(201))
    .body as Birthday;

const list = async () =>
  ((await send('get', '/notifications').expect(200)).body as NotificationList)
    .items;

const texts = async () => (await list()).map(({ text }) => text);

const dismiss = (...ids: string[]) =>
  send('post', '/notifications/dismiss', { ids }).expect(204);

const findEvents = () =>
  app.prisma.event.findMany({
    where: { userId: app.ownerId, itemType: 'notification' },
    orderBy: { id: 'asc' },
  });

/** Saves one as an older or newer version of the API might have. */
const save = (type: string, data: object, createdAt?: Date) =>
  app.prisma.notification.create({
    data: { userId: app.ownerId, type, key: type, data, createdAt },
  });

describe('a check', () => {
  it('creates a notification for a birthday', async () => {
    const { id } = await addBirthday({ day: 3, month: 5, year: 1989 });
    expect(await list()).toEqual([]);
    await check();
    expect(await list()).toEqual([
      {
        id: expect.any(String) as string,
        type: 'birthday_today',
        emoji: '🎂',
        text: 'Ada turns 38 today',
        item: { type: 'birthday', id },
        taskTitle: null,
        createdAt: expect.any(String) as string,
      },
    ]);
    const saved = await app.prisma.notification.findFirstOrThrow({
      where: { userId: app.ownerId },
    });
    expect(saved).toMatchObject({
      key: `birthday_today:${id}:2027-05-03`,
      data: { birthdayId: id, name: 'Ada', date: '2027-05-03', age: 38 },
      dismissedAt: null,
    });
  });

  it('creates nothing twice, even after it is dismissed', async () => {
    await addBirthday({ day: 3, month: 5 });
    await addBirthday({ day: 20, month: 5 });
    await check();
    await check();
    const items = await list();
    expect(items).toHaveLength(2);
    await dismiss(...items.map(({ id }) => id));
    await check();
    expect(await list()).toEqual([]);
    expect(await findEvents()).toHaveLength(4);
  });

  it('creates nothing twice when several run at once', async () => {
    await addBirthday({ day: 3, month: 5 });
    await addBirthday({ day: 20, month: 5 });
    await Promise.all([check(), check(), check()]);
    expect(await list()).toHaveLength(2);
    expect(await findEvents()).toHaveLength(2);
  });

  it('notices a birthday in advance, on the day and a year later', async () => {
    await addBirthday({ day: 2, month: 6, year: 1989 });
    await check();
    expect(await texts()).toEqual(['Ada is turning 38 in 30 days, on 2 June']);

    await travelTo('2027-06-02T12:00:00Z');
    await check();
    // Nothing is replaced, and both are true.
    expect((await list()).map(({ emoji, text }) => emoji + text)).toEqual([
      '🎂Ada turns 38 today',
      '🎁Ada turns 38 today',
    ]);

    await dismiss(...(await list()).map(({ id }) => id));
    await travelTo('2028-05-02T12:00:00Z');
    await check();
    expect(await texts()).toEqual(['Ada is turning 39 in 31 days, on 2 June']);
  });

  it('leaves out archived birthdays and the day of birth', async () => {
    const { id } = await addBirthday({ day: 3, month: 5 });
    await send('post', `/birthdays/${id}/archive`).expect(200);
    await addBirthday({ day: 3, month: 5, year: 2027 });
    await check();
    expect(await list()).toEqual([]);
  });

  it('leaves existing notifications alone when a birthday changes', async () => {
    const { id } = await addBirthday({ day: 3, month: 5, year: 1989 });
    await check();
    await send('patch', `/birthdays/${id}`, {
      name: 'Grace',
      year: 1990,
    }).expect(200);
    await check();
    expect(await texts()).toEqual(['Ada turns 38 today']);

    // A corrected date can create another.
    await travelTo('2027-05-03T13:00:00Z');
    await send('patch', `/birthdays/${id}`, { day: 4 }).expect(200);
    await check();
    expect(await texts()).toEqual([
      'Grace is turning 37 tomorrow, on 4 May',
      'Ada turns 38 today',
    ]);
    await send('post', `/birthdays/${id}/archive`).expect(200);
    expect(await list()).toHaveLength(2);
  });

  it("uses each user's time zone to decide which day it is", async () => {
    await addBirthday({ day: 4, month: 5 });
    await app.prisma.user.update({
      where: { id: app.ownerId },
      data: { timeZone: 'Asia/Hong_Kong' },
    });
    await travelTo('2027-05-03T15:59:00Z');
    await check();
    expect((await list()).map(({ type }) => type)).toEqual(['birthday_soon']);
    await travelTo('2027-05-03T16:01:00Z');
    await check();
    expect(await list()).toMatchObject([
      { type: 'birthday_today', text: 'It’s Ada’s birthday today' },
      { type: 'birthday_soon', text: 'It’s Ada’s birthday today' },
    ]);
  });

  it('fails if one type does, but still checks the others', async () => {
    const [soon] = TYPES;
    if (!soon) throw new Error('There are no types');
    await addBirthday({ day: 3, month: 5 });
    await addBirthday({ day: 4, month: 5 });
    const find = vi.spyOn(soon, 'find').mockRejectedValue(new Error('Broken'));
    await expect(check()).rejects.toThrow('Some notifications');
    expect(await list()).toMatchObject([{ type: 'birthday_today' }]);

    find.mockRestore();
    await check();
    expect(await list()).toHaveLength(2);
  });

  it('saves nothing whose event cannot be saved', async () => {
    await addBirthday({ day: 3, month: 5 });
    const record = vi
      .spyOn(EventsService.prototype, 'record')
      .mockRejectedValue(new Error('Full'));
    await expect(check()).rejects.toThrow();
    expect(await list()).toEqual([]);
    record.mockRestore();
    await check();
    expect(await list()).toHaveLength(1);
  });
});

describe('the list', () => {
  it('has the newest first, and today above the rest of a check', async () => {
    await addBirthday({ name: 'Early', day: 1, month: 6 });
    await travelTo('2027-05-03T11:00:00Z');
    await check();
    // Added first, so that the order cannot come from the birthdays.
    await addBirthday({ name: 'Today', day: 3, month: 5 });
    await addBirthday({ name: 'Soon', day: 4, month: 5 });
    await addBirthday({ name: 'Later', day: 5, month: 5 });
    await travelTo('2027-05-03T12:00:00Z');
    await check();
    const found = await texts();
    expect(found[0]).toBe('It’s Today’s birthday today');
    expect(found[3]).toMatch(/^Early/);
    // The others were created together, so they only need to keep their order.
    expect(await texts()).toEqual(found);
  });

  it('leaves out what this version cannot describe', async () => {
    const warn = vi.spyOn(Logger.prototype, 'warn').mockReturnValue();
    await addBirthday({ day: 3, month: 5 });
    await check();
    await save('from_the_future', { name: 'Zanzibar' });
    await save('birthday_soon', { name: 'Zanzibar', date: 'nonsense' });
    expect(await texts()).toEqual(['It’s Ada’s birthday today']);
    expect(warn.mock.calls.flat().join()).toMatch(/from_the_future/);
    expect(warn.mock.calls.flat().join()).not.toMatch(/Zanzibar/);
    await app.prisma.notification.deleteMany({
      where: { userId: app.ownerId, key: { in: ['birthday_soon'] } },
    });
  });
});

describe('dismissing', () => {
  const create = async () => {
    await addBirthday({ day: 3, month: 5 });
    await addBirthday({ day: 4, month: 5 });
    await check();
    const [first, second] = await list();
    if (!first || !second) throw new Error('There should be two');
    return { first, second };
  };

  it('removes only the ones that are sent', async () => {
    const { first, second } = await create();
    await dismiss(first.id, UNKNOWN_ID);
    expect(await list()).toEqual([second]);
  });

  it('keeps the first time, and records one event', async () => {
    const { first } = await create();
    await Promise.all([dismiss(first.id), dismiss(first.id)]);
    await travelTo('2027-05-04T12:00:00Z');
    await dismiss(first.id);
    const saved = await app.prisma.notification.findUniqueOrThrow({
      where: { id: first.id },
    });
    expect(saved.dismissedAt).toEqual(new Date('2027-05-03T12:00:00Z'));
    expect(
      (await findEvents()).filter(({ name }) => name.endsWith('dismissed')),
    ).toHaveLength(1);
  });

  it("ignores another user's", async () => {
    const id = app.others.notifications;
    await dismiss(id);
    expect(
      await app.prisma.notification.findUnique({ where: { id } }),
    ).toMatchObject({ dismissedAt: null });
  });

  it.each([
    {},
    { ids: 'all' },
    { ids: UNKNOWN_ID },
    { ids: ['nope'] },
    { ids: [null] },
  ])('refuses %j', async (body) => {
    await send('post', '/notifications/dismiss', body).expect(400);
  });

  it('needs a session, as the list does', async () => {
    await app.sendSignedOut('get', '/notifications').expect(401);
    await app.sendSignedOut('post', '/notifications/dismiss').expect(401);
  });
});

describe('adding the task that one suggests', () => {
  const addTask = (id: string) => send('post', `/notifications/${id}/task`);
  const createSoon = async () => {
    await addBirthday({ day: 20, month: 5 });
    await check();
    const [notification] = await list();
    if (!notification) throw new Error('There should be one');
    return notification;
  };
  const countTasks = () =>
    app.prisma.task.count({ where: { userId: app.ownerId } });

  it('adds it to Next, due today, and dismisses the notification', async () => {
    const { id, taskTitle } = await createSoon();
    expect(taskTitle).toBe('Buy a gift for Ada');
    const task = (await addTask(id).expect(201)).body as Task;
    expect(task).toMatchObject({
      title: 'Buy a gift for Ada',
      action: 'next',
      status: 'not_started',
      dueDate: '2027-05-03',
    });
    expect((await send('get', `/tasks/${task.id}`).expect(200)).body).toEqual(
      task,
    );
    expect(await list()).toEqual([]);

    const events = await app.prisma.event.findMany({
      where: {
        userId: app.ownerId,
        name: { in: ['task.created', 'notification.dismissed'] },
      },
    });
    expect(events.map(({ itemId }) => itemId).sort()).toEqual(
      [id, task.id].sort(),
    );
    // How to tell that one came from the other.
    expect(new Set(events.map(({ requestId }) => requestId)).size).toBe(1);
  });

  it("uses the day in the user's time zone", async () => {
    const { id } = await createSoon();
    await app.prisma.user.update({
      where: { id: app.ownerId },
      data: { timeZone: 'Asia/Hong_Kong' },
    });
    await travelTo('2027-05-03T16:01:00Z');
    expect((await addTask(id).expect(201)).body).toMatchObject({
      dueDate: '2027-05-04',
    });
  });

  it('adds only one when asked several times', async () => {
    const { id } = await createSoon();
    const statuses = await Promise.all(
      [1, 2, 3].map(async () => (await addTask(id)).status),
    );
    expect(statuses.sort()).toEqual([201, 404, 404]);
    expect(await countTasks()).toBe(1);
  });

  it('keeps the notification if the task cannot be saved', async () => {
    const { id } = await createSoon();
    const { record } = EventsService.prototype;
    vi.spyOn(EventsService.prototype, 'record').mockImplementation(function (
      this: EventsService,
      ...args
    ) {
      if (args[2].name === 'task.created') throw new Error('Full');
      return record.apply(this, args);
    });
    vi.spyOn(Logger.prototype, 'error').mockReturnValue();
    await addTask(id).expect(500);
    expect(await list()).toMatchObject([{ id }]);
    expect(await countTasks()).toBe(0);
  });

  it('refuses one without a task, and leaves it alone', async () => {
    await addBirthday({ day: 3, month: 5 });
    await check();
    const [notification] = await list();
    if (!notification) throw new Error('There should be one');
    await addTask(notification.id).expect(404);
    expect(await list()).toEqual([notification]);
    expect(await countTasks()).toBe(0);
  });

  it("refuses another user's, unknown ones and no session", async () => {
    await addTask(app.others.notifications).expect(404);
    await addTask(UNKNOWN_ID).expect(404);
    await addTask('nope').expect(400);
    await app
      .sendSignedOut('post', `/notifications/${UNKNOWN_ID}/task`)
      .expect(401);
  });
});

it('records events that match what was saved, without the name', async () => {
  await addBirthday({ name: 'Zanzibar', day: 3, month: 5 });
  await check();
  const [notification] = await list();
  if (!notification) throw new Error('There should be one');
  await dismiss(notification.id);

  const now = '2027-05-03T12:00:00.000Z';
  const { type, createdAt } = notification;
  const events = await findEvents();
  expect(events).toMatchObject([
    {
      name: 'notification.created',
      source: 'system',
      itemId: notification.id,
      deviceTimeZone: null,
      data: { state: { type, createdAt, dismissedAt: null } },
    },
    {
      name: 'notification.dismissed',
      source: 'android',
      itemId: notification.id,
      data: {
        changes: { dismissedAt: { from: null, to: now } },
        state: { type, createdAt, dismissedAt: now },
      },
    },
  ]);
  expect(events[0]?.requestId).toEqual(expect.any(String));
  expect(JSON.stringify(events.map(({ data }) => data))).not.toMatch(
    /Zanzibar|birthday_today:/,
  );
  // A migration that replaces the view can leave notifications out by mistake,
  // which would look the same as having no mismatches.
  expect(
    await app.prisma.$queryRaw`
      SELECT state FROM item_states WHERE item_id = ${notification.id}::uuid`,
  ).toEqual([{ state: { type, createdAt, dismissedAt: now } }]);
});
