import type { ServerResponse } from 'node:http';
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import type { Notification } from '../src/notifications/notification.dto.js';
import { CODE, next, plant, startFakePlanta } from './fake-planta.js';

const planta = await startFakePlanta();
process.env.PLANTA_ENDPOINT = planta.address;
// Imported afterwards, because the settings are read when it loads.
const { useSignedInApp } = await import('./signed-in-app.js');
const { Logger } = await import('@nestjs/common');
const { NotificationsService } =
  await import('../src/notifications/notifications.service.js');
const { runAsSystem } =
  await import('../src/request-context/request-context.js');

const PLANTS = '/v1/addedPlants';
const REFRESH = '/v1/auth/refreshToken';

const app = useSignedInApp();
const { send } = app;
let warn: ReturnType<typeof vi.spyOn>;

/** Changes what the time is, without signing anyone out. */
async function travelTo(now: string) {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(now) });
  await app.prisma.session.updateMany({
    data: { expiresAt: new Date('2100-01-01T00:00:00Z') },
  });
}

beforeEach(async () => {
  planta.reset();
  warn = vi.spyOn(Logger.prototype, 'warn').mockReturnValue();
  await travelTo('2027-07-10T08:00:00Z');
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});
afterAll(planta.stop);

const check = () => runAsSystem(() => app.find(NotificationsService).check());
const connect = (code = CODE) => send('post', '/planta/connection', { code });
const status = async () =>
  ((await send('get', '/planta/connection').expect(200)).body as object) ?? {};
const list = async () =>
  (
    (await send('get', '/notifications').expect(200)).body as {
      items: Notification[];
    }
  ).items;
const texts = async () => (await list()).map(({ text }) => text);
const findEvents = async (prefix: string) =>
  (
    await app.prisma.event.findMany({
      where: { userId: app.ownerId, name: { startsWith: prefix } },
      orderBy: { id: 'asc' },
    })
  ).map(({ name, data, source }) => ({ name, data, source }));

const thirsty = plant({ watering: next('2027-07-10') });
const overdue = plant({ watering: next('2027-07-08') });

describe('connecting', () => {
  it('saves the connection, and says so', async () => {
    expect(await status()).toEqual({ status: 'not_connected' });
    const { body } = await connect(` ${CODE} `).expect(200);
    expect(body).toEqual({ status: 'connected' });
    expect(await status()).toEqual({ status: 'connected' });
    expect(await findEvents('planta')).toEqual([
      { name: 'planta.connected', data: {}, source: 'android' },
    ]);
  });

  it('keeps the old connection when a code is refused', async () => {
    await connect().expect(200);
    const { body } = await connect('WRONG1').expect(400);
    expect(body).toMatchObject({
      message:
        'Planta did not accept this code. Each works once, for 15 minutes',
    });
    expect(await status()).toEqual({ status: 'connected' });
  });

  it('says when Planta is down', async () => {
    planta.answer('/v1/auth/authorize', (response) =>
      response.writeHead(500).end('broken'),
    );
    await connect().expect(503);
    expect(await status()).toEqual({ status: 'not_connected' });
  });

  it.each([{}, { code: 'short' }, { code: 123456 }, { code: null }])(
    'refuses %j',
    async (body) => {
      await send('post', '/planta/connection', body).expect(400);
      expect(planta.requests).toEqual([]);
    },
  );

  it('is only for the signed-in user', async () => {
    await app.sendSignedOut('get', '/planta/connection').expect(401);
    await app
      .sendSignedOut('post', '/planta/connection')
      .send({ code: CODE })
      .expect(401);
  });
});

describe('the daily notification', () => {
  it('counts the tasks on every page', async () => {
    planta.setPages([thirsty, overdue], [], [thirsty]);
    await connect().expect(200);
    await check();
    expect(await list()).toEqual([
      {
        id: expect.any(String) as string,
        type: 'plants_due',
        emoji: '🪴',
        text: 'Time to look after the plants: 2 tasks due today and 1 overdue',
        taskTitle: null,
        link: { label: 'Open Planta', url: 'https://link.getplanta.com' },
        createdAt: expect.any(String) as string,
      },
    ]);
    expect(
      planta.requests
        .filter(({ path }) => path === PLANTS)
        .map(({ cursor }) => cursor),
    ).toEqual([null, '1', '2']);
  });

  it('asks Planta once a day, even if nothing is due', async () => {
    await connect().expect(200);
    await check();
    const asked = planta.requests.length;
    await check();
    expect(planta.requests).toHaveLength(asked);
    expect(await list()).toEqual([]);

    await travelTo('2027-07-11T08:00:00Z');
    await check();
    expect(planta.requests.length).toBeGreaterThan(asked);
  });

  it('asks nothing without a connection', async () => {
    await check();
    expect(planta.requests).toEqual([]);
  });

  it('shows each day only its own', async () => {
    planta.setPages([thirsty]);
    await connect().expect(200);
    await check();
    // 23:30 in London, and then 00:30.
    await travelTo('2027-07-10T22:30:00Z');
    expect(await texts()).toEqual([
      'Time to look after the plants: 1 task due today',
    ]);
    await travelTo('2027-07-10T23:30:00Z');
    expect(await list()).toEqual([]);
    await check();
    expect(await texts()).toEqual([
      'Time to look after the plants: 1 task overdue',
    ]);
  });

  it('does not come back once it is dismissed', async () => {
    planta.setPages([thirsty]);
    await connect().expect(200);
    await check();
    const ids = (await list()).map(({ id }) => id);
    await send('post', '/notifications/dismiss', { ids }).expect(204);
    await check();
    expect(await list()).toEqual([]);
  });

  it('is under the birthdays of the same check', async () => {
    planta.setPages([thirsty]);
    await connect().expect(200);
    await send('post', '/birthdays', { name: 'Ada', day: 10, month: 7 }).expect(
      201,
    );
    await check();
    expect((await list()).map(({ type, link }) => [type, !!link])).toEqual([
      ['birthday_today', false],
      ['plants_due', true],
    ]);
  });

  it('keeps nothing else about the plants, and no token in events', async () => {
    planta.setPages([thirsty]);
    await connect().expect(200);
    await check();
    const saved = JSON.stringify([
      await app.prisma.plantaConnection.findMany(),
      await app.prisma.notification.findMany(),
    ]);
    expect(saved).not.toMatch(/Zanzibar|access-/);
    const events = JSON.stringify(
      (await app.prisma.event.findMany()).map(({ data }) => data),
    );
    expect(events).not.toMatch(/Zanzibar|access-|refresh-|ABC123/);
  });
});

describe('the sign-in to Planta', () => {
  const savedToken = async () =>
    (
      await app.prisma.plantaConnection.findUniqueOrThrow({
        where: { userId: app.ownerId },
      })
    ).refreshToken;

  it('replaces the token each time, even if the plants cannot be read', async () => {
    await connect().expect(200);
    const first = await savedToken();
    planta.answer(PLANTS, (response) => response.writeHead(500).end());
    await check();
    expect(await savedToken()).not.toBe(first);
    expect(await savedToken()).toBe(planta.refreshToken);

    planta.recover();
    planta.setPages([thirsty]);
    await check();
    expect(await list()).toHaveLength(1);
  });

  it('asks the user once to connect again, and stops trying', async () => {
    planta.setPages([thirsty]);
    await connect().expect(200);
    planta.disconnect();
    await check();
    expect(await list()).toMatchObject([
      { type: 'planta_rejected', text: 'Planta needs connecting again' },
    ]);
    expect(await status()).toEqual({ status: 'rejected' });
    const asked = planta.requests.length;
    await travelTo('2027-07-11T08:00:00Z');
    await check();
    expect(planta.requests).toHaveLength(asked);
    expect(await list()).toHaveLength(1);

    await connect().expect(200);
    expect(await status()).toEqual({ status: 'connected' });
    await check();
    expect((await list()).map(({ type }) => type)).toEqual([
      'plants_due',
      'planta_rejected',
    ]);
    expect((await findEvents('planta')).map(({ name }) => name)).toEqual([
      'planta.connected',
      'planta.rejected',
      'planta.connected',
    ]);
  });

  it('needs connecting again once there is no subscription', async () => {
    await connect().expect(200);
    planta.answer(PLANTS, (response) =>
      response
        .writeHead(400, { 'content-type': 'application/json' })
        .end(JSON.stringify({ errorType: 'not_premium', message: 'Pay' })),
    );
    await check();
    expect(await status()).toEqual({ status: 'rejected' });
  });
});

/** Ways for Planta to fail, some of which repeat what is private. */
const failures: [string, string, (response: ServerResponse) => unknown][] = [
  ['is broken', REFRESH, (response) => response.writeHead(500).end('Zanzibar')],
  ['is busy', PLANTS, (response) => response.writeHead(429).end('Zanzibar')],
  ['closes the connection', PLANTS, (response) => response.destroy()],
  ['does not send JSON', PLANTS, (response) => response.end('Zanzibar')],
  [
    'changes its form',
    PLANTS,
    (response) => response.end(JSON.stringify({ plants: ['Zanzibar'] })),
  ],
  [
    'sends us elsewhere',
    REFRESH,
    (response) => response.writeHead(307, { location: '/elsewhere' }).end(),
  ],
  [
    'never reaches the last page',
    PLANTS,
    (response) =>
      response.end(JSON.stringify({ data: [], pagination: { nextPage: '1' } })),
  ],
];

describe('when Planta fails', () => {
  it.each(failures)(
    'and %s, the check still works and tries again',
    async (_, path, answer) => {
      planta.setPages([thirsty]);
      await connect().expect(200);
      await send('post', '/birthdays', {
        name: 'Ada',
        day: 10,
        month: 7,
      }).expect(201);
      planta.answer(path, answer);
      await check();
      expect((await list()).map(({ type }) => type)).toEqual([
        'birthday_today',
      ]);
      expect(await status()).toEqual({ status: 'connected' });
      const logged = warn.mock.calls.flat().join();
      expect(logged).toMatch(/^Planta /);
      expect(logged).not.toMatch(/Zanzibar|refresh-|access-/);

      planta.recover();
      await check();
      expect(await list()).toHaveLength(2);
    },
  );
});
