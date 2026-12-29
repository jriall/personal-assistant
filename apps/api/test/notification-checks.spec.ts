import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { clearDatabase } from './clear-database.js';
import { startFakeGoogle } from './fake-google.js';

const ACCOUNT = 'scheduler@my-project.iam.gserviceaccount.com';
const AUDIENCE = 'http://localhost:3000/api/notification-checks';
const PATH = '/notification-checks';

// Read when the app's modules load, so this must come before they do.
vi.stubEnv('NOTIFICATION_CHECKS_ACCOUNT', ACCOUNT);
const { AppModule } = await import('../src/app.module.js');
const { GOOGLE_ISSUER } = await import('../src/auth/google.service.js');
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

// Someone whose birthday is today, so that a check always has something to do.
beforeEach(async () => {
  await clearDatabase(prisma);
  const { id: userId } = await prisma.user.create({
    data: { email: 'owner@example.com', timeZone: 'UTC' },
  });
  const now = new Date();
  await prisma.birthday.create({
    data: {
      userId,
      name: 'Ada',
      day: now.getUTCDate(),
      month: now.getUTCMonth() + 1,
    },
  });
});

afterAll(async () => {
  await clearDatabase(prisma);
  await app.close();
  await google.stop();
});

const claims = { email: ACCOUNT };
const check = (token?: string) => {
  const sent = request(app.getHttpServer()).post(PATH);
  return token === undefined ? sent : sent.auth(token, { type: 'bearer' });
};

it('runs for the scheduler, and says nothing about what it found', async () => {
  const response = await check(await google.idToken(AUDIENCE, claims)).expect(
    204,
  );
  expect(response.text).toBe('');
  expect(await prisma.event.findMany({ orderBy: { id: 'asc' } })).toMatchObject(
    [{ name: 'notification.created', source: 'system' }],
  );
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
    'another issuer',
    () => google.idToken(AUDIENCE, { ...claims, iss: 'https://example.com' }),
    401,
  ],
  ['a token for signing in', () => google.idToken('test-client', claims), 401],
  [
    "a token for the API's own address",
    () => google.idToken('http://localhost:3000/api', claims),
    401,
  ],
  [
    'another service account',
    () =>
      google.idToken(AUDIENCE, {
        email: 'other@my-project.iam.gserviceaccount.com',
      }),
    403,
  ],
  ["the owner's own account", () => google.idToken(AUDIENCE), 403],
  [
    'an email that is not verified',
    () => google.idToken(AUDIENCE, { ...claims, email_verified: false }),
    403,
  ],
  [
    'a token without an email',
    () => google.idToken(AUDIENCE, { email: undefined }),
    403,
  ],
])('refuses %s', async (_, getToken, status) => {
  await check(await getToken()).expect(status);
  expect(await prisma.notification.count()).toBe(0);
});

it("does not let the scheduler's token sign in", async () => {
  const idToken = await google.idToken(AUDIENCE, claims);
  await request(app.getHttpServer())
    .post('/auth/google/id-token')
    .send({ idToken, deviceName: 'Phone' })
    .expect(401);
});

it('is not in the OpenAPI spec', () => {
  expect(Object.keys(createOpenApiDocument(app).paths)).not.toContain(PATH);
});
