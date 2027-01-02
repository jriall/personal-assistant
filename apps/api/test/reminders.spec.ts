import { randomUUID } from 'node:crypto';
import { Logger, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  expect,
  it,
  vi,
} from 'vitest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { clearDatabase } from './clear-database.js';
import { startFakeFcm } from './fake-fcm.js';
import { startFakeGoogle } from './fake-google.js';

const ACCOUNT = 'reminders@my-project.iam.gserviceaccount.com';
const CHECKS_ACCOUNT = 'scheduler@my-project.iam.gserviceaccount.com';
const PATH = '/reminders/runs';
const AUDIENCE = `http://localhost:3000/api${PATH}`;
/** 21:00 in London, on a Wednesday. */
const NOW = new Date('2027-05-05T20:00:00Z');

const fcm = await startFakeFcm();
// Read when the app's modules load, so this must come before they do.
vi.stubEnv('REMINDERS_ACCOUNT', ACCOUNT);
vi.stubEnv('NOTIFICATION_CHECKS_ACCOUNT', CHECKS_ACCOUNT);
vi.stubEnv('FIREBASE_PROJECT_ID', 'push-project');
vi.stubEnv('FCM_ENDPOINT', fcm.address);
const { AppModule } = await import('../src/app.module.js');
const { GOOGLE_ISSUER } = await import('../src/auth/google.service.js');
const { createOpenApiDocument } = await import('../src/openapi.js');

let app: INestApplication<App>;
let google: Awaited<ReturnType<typeof startFakeGoogle>>;
let prisma: PrismaService;
let userId: string;

beforeAll(async () => {
  google = await startFakeGoogle();
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(GOOGLE_ISSUER)
    .useValue(google.issuer)
    .compile();
  app = module.createNestApplication({ logger: false });
  await app.init();
  prisma = app.get(PrismaService);
});

const addPhone = (pushAddress: string | null, expiresAt = '2027-06-01') =>
  prisma.session.create({
    data: {
      userId,
      pushAddress,
      tokenHash: randomUUID(),
      expiresAt: new Date(expiresAt),
    },
  });
const addHabit = (period: 'day' | 'week' = 'day') =>
  prisma.habit.create({
    data: {
      id: randomUUID(),
      userId,
      name: 'Private habit',
      targets: {
        create: { startsOn: new Date('2027-05-01'), amount: 1, period },
      },
    },
  });

beforeEach(async () => {
  fcm.reset();
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
  await clearDatabase(prisma);
  ({ id: userId } = await prisma.user.create({
    data: { email: 'owner@example.com', timeZone: 'Europe/London' },
  }));
});
afterEach(() => {
  vi.restoreAllMocks();
});
afterAll(async () => {
  vi.useRealTimers();
  await clearDatabase(prisma);
  await app.close();
  await google.stop();
  await fcm.stop();
});

const claims = { email: ACCOUNT };
const run = (token?: string) => {
  const sent = request(app.getHttpServer()).post(PATH);
  return token === undefined ? sent : sent.auth(token, { type: 'bearer' });
};
const runNow = async () => run(await google.idToken(AUDIENCE, claims));
const spyOnLog = () => vi.spyOn(Logger.prototype, 'log').mockReturnValue();
const sentTo = () => fcm.requests.map(({ message }) => message.token).sort();

it('sends how many habits are left to each phone, until midnight', async () => {
  const log = spyOnLog();
  await addHabit();
  await addHabit();
  await addPhone('first');
  await addPhone('second');
  await addPhone(null);
  await addPhone('expired', '2027-05-01');

  const response = await runNow();
  expect([response.status, response.text]).toEqual([204, '']);
  expect(sentTo()).toEqual(['first', 'second']);
  expect(fcm.requests[0]?.message).toMatchObject({
    notification: { title: '2 habits still to do' },
    data: { screen: 'habits' },
    android: {
      ttl: '10800s',
      notification: { channel_id: 'habits', tag: 'habits' },
    },
  });
  expect(log).toHaveBeenCalledWith(
    'Habit reminder: 2 left, 2 phones, 2 accepted, 0 unregistered, 0 failed',
  );
  // Neither to Google, nor in the log or the history.
  expect(JSON.stringify(fcm.requests)).not.toContain('Private');
  expect(JSON.stringify(log.mock.calls)).not.toMatch(/Private|first|second/);
  const events = await prisma.event.findMany();
  expect(events).toMatchObject([
    {
      name: 'reminder.sent',
      source: 'system',
      data: { kind: 'habits', count: 2 },
    },
  ]);
});

it('reminds of a weekly habit days before the week ends', async () => {
  await addHabit('week');
  await addPhone('first');
  expect((await runNow()).status).toBe(204);
  expect(fcm.requests[0]?.message).toMatchObject({
    notification: { title: '1 habit still to do' },
  });
});

it('sends nothing when every habit is done', async () => {
  const log = spyOnLog();
  const { id } = await addHabit();
  await prisma.habitDay.create({
    data: { habitId: id, date: new Date('2027-05-05'), amount: 1 },
  });
  await addPhone('first');
  expect((await runNow()).status).toBe(204);
  expect(fcm.requests).toEqual([]);
  expect(log).toHaveBeenCalledWith(
    'Habit reminder: not sent, because none are left',
  );
  expect(await prisma.event.count()).toBe(0);
});

it('succeeds when no phone has notifications on', async () => {
  const log = spyOnLog();
  await addHabit();
  await addPhone(null);
  expect((await runNow()).status).toBe(204);
  expect(log).toHaveBeenCalledWith(
    'Habit reminder: 1 left, 0 phones, 0 accepted, 0 unregistered, 0 failed',
  );
  expect(await prisma.event.count()).toBe(0);
});

it('reaches the other phones when one address no longer works', async () => {
  const log = spyOnLog();
  await addHabit();
  const { id } = await addPhone('old');
  await addPhone('new');
  fcm.answers.set('old', { status: 404, errorCode: 'UNREGISTERED' });
  expect((await runNow()).status).toBe(204);
  expect(sentTo()).toEqual(['new', 'old']);
  expect(log).toHaveBeenCalledWith(
    'Habit reminder: 1 left, 2 phones, 1 accepted, 1 unregistered, 0 failed',
  );
  const { pushAddress } = await prisma.session.findUniqueOrThrow({
    where: { id },
  });
  expect(pushAddress).toBeNull();
  const events = await prisma.event.findMany({ orderBy: { id: 'asc' } });
  expect(events).toMatchObject([
    { name: 'push.turned_off', source: 'system' },
    { name: 'reminder.sent' },
  ]);
});

it('fails after trying every phone, so that it is tried again', async () => {
  const info = spyOnLog();
  const log = vi.spyOn(Logger.prototype, 'error').mockReturnValue();
  await addHabit();
  await addPhone('broken');
  await addPhone('working');
  fcm.answers.set('broken', { status: 503, errorCode: 'UNAVAILABLE' });
  expect((await runNow()).status).toBe(500);
  expect(sentTo()).toEqual(['broken', 'working']);
  expect(await prisma.event.findMany()).toMatchObject([
    { name: 'reminder.sent' },
  ]);
  expect(log).toHaveBeenCalledWith('FCM answered 503 UNAVAILABLE');
  expect(info).toHaveBeenCalledWith(
    'Habit reminder: 1 left, 2 phones, 1 accepted, 0 unregistered, 1 failed',
  );
  expect(JSON.stringify(log.mock.calls)).not.toContain('broken');
});

it.each<[string, () => Promise<string> | undefined, number]>([
  ['no token', () => undefined, 401],
  [
    'a token for checking notifications',
    () =>
      google.idToken('http://localhost:3000/api/notification-checks', claims),
    401,
  ],
  [
    'the account that checks notifications',
    () => google.idToken(AUDIENCE, { email: CHECKS_ACCOUNT }),
    403,
  ],
  ["the owner's own account", () => google.idToken(AUDIENCE), 403],
])('refuses %s', async (_, getToken, status) => {
  await addHabit();
  await addPhone('first');
  await run(await getToken()).expect(status);
  expect(fcm.requests).toEqual([]);
});

it('is not in the OpenAPI spec', () => {
  const paths = Object.keys(createOpenApiDocument(app).paths);
  expect(paths).toContain('/push-address');
  expect(paths).not.toContain(PATH);
});
