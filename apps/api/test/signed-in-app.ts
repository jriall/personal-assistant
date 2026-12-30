import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Type } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { GOOGLE_CALENDAR } from '../src/calendar/calendar.service.js';
import { GOOGLE } from '../src/calendar/google-calendar.js';
import { hash, SESSION_LIFETIME_MS } from '../src/auth/session.service.js';
import { setRequestLimits } from '../src/request-limits.js';
import { APP_FETCH } from '../src/oauth/oauth-provider.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { clearDatabase } from './clear-database.js';
import { fetchApp } from './claude.js';

export const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';

export async function createApp(googleCalendar = GOOGLE) {
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(APP_FETCH)
    .useValue(fetchApp)
    .overrideProvider(GOOGLE_CALENDAR)
    .useValue(googleCalendar)
    .compile();
  const app = module.createNestApplication<NestExpressApplication>({
    logger: false,
  });
  setRequestLimits(app);
  return app.init();
}

/**
 * Runs the API for a test file. Each test starts with a signed-in owner who
 * has no data, and another user who has one of everything. A stand-in for Google
 * Calendar is only needed by tests that set CALENDAR_IDS.
 */
export function useSignedInApp(googleCalendar?: typeof GOOGLE) {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let token: string;
  let ownerId: string;
  let others: {
    areas: string;
    projects: string;
    tasks: string;
    books: string;
    notes: string;
    birthdays: string;
    habits: string;
    notifications: string;
  };

  // Not through the API, so that each test starts without any events.
  async function signIn(userId: string, deviceName?: string) {
    const token = randomUUID();
    const expiresAt = new Date(Date.now() + SESSION_LIFETIME_MS);
    await prisma.session.create({
      data: { userId, deviceName, tokenHash: hash(token), expiresAt },
    });
    return token;
  }

  beforeAll(async () => {
    app = await createApp(googleCalendar);
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await clearDatabase(prisma);
    const owner = await prisma.user.create({
      data: { email: 'owner@example.com' },
    });
    ownerId = owner.id;
    token = await signIn(owner.id);
    const { id: userId } = await prisma.user.create({
      data: { email: 'other@example.com' },
    });
    const data = { userId, name: 'Private' };
    const area = await prisma.area.create({ data });
    const project = await prisma.project.create({ data });
    const task = await prisma.task.create({
      data: { userId, title: 'Private' },
    });
    const book = await prisma.book.create({
      data: { userId, title: 'Private' },
    });
    const note = await prisma.note.create({
      data: { userId, title: 'Private' },
    });
    const birthday = await prisma.birthday.create({
      data: { userId, name: 'Private', day: 1, month: 1 },
    });
    const habit = await prisma.habit.create({
      data: {
        id: randomUUID(),
        ...data,
        targets: {
          create: {
            startsOn: new Date('2026-01-01'),
            amount: 1,
            period: 'day',
          },
        },
      },
    });
    const notification = await prisma.notification.create({
      data: { userId, type: 'private', key: 'private', data: {} },
    });
    others = {
      areas: area.id,
      projects: project.id,
      tasks: task.id,
      books: book.id,
      notes: note.id,
      birthdays: birthday.id,
      habits: habit.id,
      notifications: notification.id,
    };
  });

  afterAll(async () => {
    await clearDatabase(prisma);
    await app.close();
  });

  return {
    get prisma() {
      return prisma;
    },
    /** One of the API's own services, for what no endpoint does. */
    find: <Service>(service: Type<Service>): Service => app.get(service),
    /** Signs a user in on another device, and returns the token. */
    signIn,
    get ownerId() {
      return ownerId;
    },
    /** The signed-in owner's token. */
    get token() {
      return token;
    },
    /** Starts listening, for clients that need an address, and returns it. */
    async listen() {
      if (!app.getHttpServer().listening) await app.listen(0, '127.0.0.1');
      return app.getUrl();
    },
    /** IDs of the other user's items. */
    get others() {
      return others;
    },
    sendSignedOut: (method: Method, path: string) =>
      request(app.getHttpServer())[method](path),
    send: (method: Method, path: string, body?: object) =>
      request(app.getHttpServer())
        [method](path)
        .auth(token, { type: 'bearer' })
        .send(body),
  };
}
