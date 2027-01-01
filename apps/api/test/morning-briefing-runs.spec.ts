import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { clearDatabase } from './clear-database.js';
import { send, startFakeAnthropic } from './fake-anthropic.js';
import { startFakeGoogle } from './fake-google.js';

const ACCOUNT = 'briefing@my-project.iam.gserviceaccount.com';
const CHECKS_ACCOUNT = 'scheduler@my-project.iam.gserviceaccount.com';
const PATH = '/morning-briefing/runs';
const AUDIENCE = `http://localhost:3000/api${PATH}`;

const anthropic = await startFakeAnthropic();
// Read when the app's modules load, so this must come before they do.
vi.stubEnv('MORNING_BRIEFING_ACCOUNT', ACCOUNT);
vi.stubEnv('NOTIFICATION_CHECKS_ACCOUNT', CHECKS_ACCOUNT);
vi.stubEnv('ANTHROPIC_API_KEY', 'sk-ant-test');
vi.stubEnv('ANTHROPIC_ENDPOINT', anthropic.address);
const { AppModule } = await import('../src/app.module.js');
const { GOOGLE_ISSUER } = await import('../src/auth/google.service.js');
const { MorningBriefingService } =
  await import('../src/morning-briefing/morning-briefing.service.js');
const { createOpenApiDocument } = await import('../src/openapi.js');

let app: INestApplication<App>;
let google: Awaited<ReturnType<typeof startFakeGoogle>>;
let prisma: PrismaService;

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

beforeEach(async () => {
  anthropic.reset();
  const briefing = app.get(MorningBriefingService);
  briefing['kept'].clear();
  briefing['askedAt'].clear();
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-05-05T04:00:00Z') });
  await clearDatabase(prisma);
  const { id: userId } = await prisma.user.create({
    data: { email: 'owner@example.com', timeZone: 'Europe/London' },
  });
  await prisma.task.create({
    data: { userId, title: 'Books', dueDate: new Date('2027-05-05') },
  });
});

afterAll(async () => {
  vi.useRealTimers();
  await clearDatabase(prisma);
  await app.close();
  await google.stop();
  await anthropic.stop();
});

const claims = { email: ACCOUNT };
const run = (token?: string) => {
  const sent = request(app.getHttpServer()).post(PATH);
  return token === undefined ? sent : sent.auth(token, { type: 'bearer' });
};

it('writes the briefing for the scheduler, once, and returns nothing', async () => {
  const token = await google.idToken(AUDIENCE, claims);
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await run(token).expect(204);
    expect(response.text).toBe('');
  }
  expect(anthropic.requests).toHaveLength(1);
  expect(anthropic.requests[0]?.body.messages[0]?.content).toContain(
    'Now: Wednesday 05:00',
  );
  expect(await prisma.event.findMany()).toMatchObject([
    {
      name: 'morning_briefing.requested',
      source: 'system',
      data: { outcome: 'written' },
    },
  ]);
});

it('succeeds when Claude fails, because a later visit tries again', async () => {
  anthropic.answer((response) => send(response, '{}', 400));
  await run(await google.idToken(AUDIENCE, claims)).expect(204);
  expect(await prisma.event.findMany()).toMatchObject([
    { data: { outcome: 'failed' } },
  ]);
});

it.each<[string, () => Promise<string> | string | undefined, number]>([
  ['no token', () => undefined, 401],
  ['nonsense', () => 'nonsense', 401],
  [
    'an expired token',
    () => google.idToken(AUDIENCE, claims, { expires: '-1m' }),
    401,
  ],
  [
    'a badly signed token',
    () => google.idToken(AUDIENCE, claims, { wrongKey: true }),
    401,
  ],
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
  [
    'an email that is not verified',
    () => google.idToken(AUDIENCE, { ...claims, email_verified: false }),
    403,
  ],
])('refuses %s', async (_, getToken, status) => {
  await run(await getToken()).expect(status);
  expect(anthropic.requests).toEqual([]);
});

it('is not in the OpenAPI spec', () => {
  const paths = Object.keys(createOpenApiDocument(app).paths);
  expect(paths).toContain('/morning-briefing');
  expect(paths).not.toContain(PATH);
});
