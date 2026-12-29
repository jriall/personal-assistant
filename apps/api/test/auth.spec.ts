import { Controller, Get, Post, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { AppModule } from '../src/app.module.js';
import { AuthCookies } from '../src/auth/auth-cookies.js';
import { SESSION_LIFETIME_MS } from '../src/auth/session.service.js';
import { GOOGLE_ISSUER, GoogleService } from '../src/auth/google.service.js';
import type { Env } from '../src/config/env.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { clearDatabase } from './clear-database.js';
import { ConfigService } from '@nestjs/config';
import { startFakeGoogle } from './fake-google.js';

const ORIGIN = 'http://localhost:3000';
const rejected = (error: string) => `${ORIGIN}/sign-in?error=${error}`;

@Controller('probe')
class ProbeController {
  @Get()
  read() {
    return {};
  }

  @Post()
  change() {
    return {};
  }
}

describe('auth', () => {
  let app: INestApplication<App>;
  let google: Awaited<ReturnType<typeof startFakeGoogle>>;
  let prisma: PrismaService;

  beforeAll(async () => {
    google = await startFakeGoogle();
    const module = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [ProbeController],
    })
      .overrideProvider(GOOGLE_ISSUER)
      .useValue(google.issuer)
      .compile();
    app = module.createNestApplication({ logger: false });
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(() => clearDatabase(prisma));
  afterEach(async () => {
    vi.useRealTimers();
    await clearDatabase(prisma);
  });
  afterAll(async () => {
    await app.close();
    await google.stop();
  });

  const api = () => request(app.getHttpServer());

  /** Starts sign-in in a new browser. */
  async function start() {
    const browser = request.agent(app.getHttpServer());
    const response = await browser.get('/auth/google').expect(302);
    return { browser, url: response.headers.location as string };
  }

  async function signIn() {
    const { browser, url } = await start();
    const response = await browser
      .get('/auth/google/callback')
      .query(await google.approve(url))
      .expect(302);
    const cookies = response.headers['set-cookie'] as unknown as string[];
    const cookie = cookies.find((value) => value.startsWith('session=')) ?? '';
    const token = /^session=([^;]+)/.exec(cookie)?.[1] ?? '';
    return { browser, response, cookie, token };
  }

  describe('sign-in', () => {
    it('signs the owner in', async () => {
      const { browser, response, cookie } = await signIn();

      expect(response.headers.location).toBe(`${ORIGIN}/`);
      expect(cookie).toMatch(/; HttpOnly/);
      expect(cookie).toMatch(/; SameSite=Lax/);
      const me = await browser.get('/auth/me').expect(200);
      expect(me.body).toEqual({
        id: expect.any(String),
        email: 'owner@example.com',
        name: 'Test Owner',
      });
    });

    it.each([
      [
        'returns to connecting an app',
        'a'.repeat(43),
        `/connect/${'a'.repeat(43)}`,
      ],
      ['does not return to another page', '//example.com', '/'],
      ['does not return to several pages', ['a'.repeat(43), 'b'], '/'],
    ])('%s', async (_, connect, page) => {
      const browser = request.agent(app.getHttpServer());
      const { headers } = await browser.get('/auth/google').query({ connect });
      await browser
        .get('/auth/google/callback')
        .query(await google.approve(headers.location as string))
        .expect('Location', `${ORIGIN}${page}`);
    });

    it('asks Google for only the email and name, with PKCE', async () => {
      const { url } = await start();
      expect(Object.fromEntries(new URL(url).searchParams)).toMatchObject({
        redirect_uri: `${ORIGIN}/api/auth/google/callback`,
        response_type: 'code',
        scope: 'openid email profile',
        code_challenge_method: 'S256',
      });
    });

    it('reuses the same user on later sign-ins', async () => {
      await signIn();
      await signIn();
      expect(await prisma.user.count()).toBe(1);
      expect(await prisma.session.count()).toBe(2);
    });

    it('adds the name of a user who signed in before it was saved', async () => {
      await prisma.user.create({ data: { email: 'owner@example.com' } });
      const { browser } = await signIn();
      const me = await browser.get('/auth/me').expect(200);
      expect(me.body).toMatchObject({ name: 'Test Owner' });
    });

    it.each([undefined, ' ', 1])(
      'keeps the saved name when Google sends %j',
      async (name) => {
        await signIn();
        const { browser, url } = await start();
        await browser
          .get('/auth/google/callback')
          .query(await google.approve(url, { name }))
          .expect('Location', `${ORIGIN}/`);
        const me = await browser.get('/auth/me').expect(200);
        expect(me.body).toMatchObject({ name: 'Test Owner' });
      },
    );

    it('ignores case when matching the owner', async () => {
      const { browser, url } = await start();
      await browser
        .get('/auth/google/callback')
        .query(await google.approve(url, { email: 'Owner@Example.com' }))
        .expect(302);
    });

    it.each([
      ['another account', { email: 'someone@example.com' }],
      ['an unverified email', { email_verified: false }],
      ['a missing verified flag', { email_verified: undefined }],
      ['a missing email', { email: undefined }],
    ])('rejects %s', async (_, claims) => {
      const { browser, url } = await start();
      await browser
        .get('/auth/google/callback')
        .query(await google.approve(url, claims))
        .expect('Location', rejected('not-allowed'));
      await browser.get('/auth/me').expect(401);
      expect(await prisma.user.count()).toBe(0);
    });

    it.each([
      ['nonce', { nonce: 'wrong' }],
      ['audience', { aud: 'another-client' }],
      ['issuer', { iss: 'https://example.com' }],
    ])('rejects an ID token with the wrong %s', async (_, claims) => {
      const { browser, url } = await start();
      await browser
        .get('/auth/google/callback')
        .query(await google.approve(url, claims))
        .expect('Location', rejected('failed'));
      expect(await prisma.session.count()).toBe(0);
    });

    it('rejects an ID token signed with an unknown key', async () => {
      const { browser, url } = await start();
      await browser
        .get('/auth/google/callback')
        .query(await google.approve(url, {}, { wrongKey: true }))
        .expect('Location', rejected('failed'));
    });

    it('rejects the wrong state', async () => {
      const { browser, url } = await start();
      const query = await google.approve(url);
      await browser
        .get('/auth/google/callback')
        .query({ ...query, state: 'wrong' })
        .expect('Location', rejected('failed'));
    });

    it('rejects a response in a browser that did not start sign-in', async () => {
      const { url } = await start();
      const query = await google.approve(url);
      await api()
        .get('/auth/google/callback')
        .query(query)
        .expect('Location', rejected('failed'));

      const { browser: other } = await start();
      await other
        .get('/auth/google/callback')
        .query(query)
        .expect('Location', rejected('failed'));
    });

    it('rejects a response that is used twice', async () => {
      const { browser, url } = await start();
      const query = await google.approve(url);
      await browser.get('/auth/google/callback').query(query).expect(302);
      await browser
        .get('/auth/google/callback')
        .query(query)
        .expect('Location', rejected('failed'));
    });

    it('handles the user cancelling', async () => {
      const { browser, url } = await start();
      const { state } = await google.approve(url);
      await browser
        .get('/auth/google/callback')
        .query({ error: 'access_denied', state })
        .expect('Location', rejected('failed'));
    });
  });

  describe('sign-in with an ID token', () => {
    const exchange = (idToken: unknown, deviceName: unknown = 'My phone') =>
      api().post('/auth/google/id-token').send({ idToken, deviceName });

    const isWaitingForLock = async () => {
      const waiting = await prisma.$queryRaw<unknown[]>`
        SELECT pid FROM pg_stat_activity
        WHERE datname = current_database() AND wait_event_type = 'Lock'`;
      return waiting.length > 0;
    };

    it('signs the owner in', async () => {
      const response = await exchange(await google.idToken('test-client'));
      expect(response.status).toBe(201);
      expect(response.body).toEqual({ token: expect.any(String) });
      expect(response.headers['cache-control']).toBe('no-store');
      expect(response.headers['set-cookie']).toBeUndefined();

      const { token } = response.body as { token: string };
      const me = await api().get('/auth/me').auth(token, { type: 'bearer' });
      expect(me.body).toMatchObject({
        email: 'owner@example.com',
        name: 'Test Owner',
      });
      const session = await prisma.session.findFirstOrThrow();
      expect(session.deviceName).toBe('My phone');
      const event = await prisma.event.findFirstOrThrow();
      expect(event).toMatchObject({
        name: 'session.started',
        source: 'android',
      });
      // Never the name of the device, which its owner may have chosen.
      expect(event.data).toEqual({ sessionId: session.id, client: 'android' });
    });

    it.each([
      ['another account', { email: 'someone@example.com' }],
      ['an unverified email', { email_verified: false }],
      ['a missing verified flag', { email_verified: undefined }],
      ['a missing email', { email: undefined }],
    ])('rejects %s', async (_, claims) => {
      await exchange(await google.idToken('test-client', claims)).expect(403);
      expect(await prisma.user.count()).toBe(0);
    });

    it.each([
      ['for another audience', { aud: 'another-client' }, {}],
      ['from another issuer', { iss: 'https://example.com' }, {}],
      ['signed with an unknown key', {}, { wrongKey: true }],
      ['that has expired', {}, { expires: '-1s' }],
    ])('rejects a token %s', async (_, claims, options) => {
      const token = await google.idToken('test-client', claims, options);
      await exchange(token).expect(401, {
        statusCode: 401,
        message: 'Sign-in failed',
      });
      expect(await prisma.session.count()).toBe(0);
    });

    it('rejects a token that is not signed, or not a token', async () => {
      const [, payload] = (await google.idToken('test-client')).split('.');
      const header = Buffer.from('{"alg":"none"}').toString('base64url');
      await exchange(`${header}.${payload}.`).expect(401);
      await exchange('nonsense').expect(401);
    });

    it('rejects a token that is used twice, however it is written', async () => {
      const token = await google.idToken('test-client');
      await exchange(token).expect(201);
      await exchange(token).expect(401);
      await exchange(`${token}==`).expect(401);
      expect(await prisma.session.count()).toBe(1);
    });

    it('accepts a token only once when it is sent twice at once', async () => {
      const token = await google.idToken('test-client');
      const responses = await Promise.all([exchange(token), exchange(token)]);
      expect(responses.map(({ status }) => status).sort()).toEqual([201, 401]);
    });

    it('accepts a first sign-in while another one is creating the user', async () => {
      const token = await google.idToken('test-client');
      const { response } = await prisma.$transaction(async (other) => {
        await other.user.create({ data: { email: 'owner@example.com' } });
        // Wrapped in an object, so that the transaction does not wait for it.
        const signIn = { response: exchange(token).then((sent) => sent) };
        // The request can only finish once this transaction has.
        await vi.waitUntil(isWaitingForLock, { timeout: 3000 });
        return signIn;
      });
      expect((await response).status).toBe(201);
      expect(await prisma.user.count()).toBe(1);
    });

    it('rejects a used token that expires while it is being checked', async () => {
      const token = await google.idToken('test-client');
      await exchange(token).expect(201);

      const service = app.get(GoogleService);
      const verify = service.verifyIdToken.bind(service);
      const spy = vi
        .spyOn(service, 'verifyIdToken')
        .mockImplementation(async (idToken) => {
          const claims = await verify(idToken);
          const now = Date.now() + 5 * 60 * 1000 + 1000;
          vi.useFakeTimers({ toFake: ['Date'], now });
          return claims;
        });
      const response = await exchange(token);
      spy.mockRestore();
      expect(response.status).toBe(401);
      expect(await prisma.session.count()).toBe(1);
    });

    it('forgets used tokens once they have expired', async () => {
      await exchange(await google.idToken('test-client')).expect(201);
      vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 11 * 60 * 1000 });
      await exchange(await google.idToken('test-client')).expect(201);
      expect(await prisma.usedIdToken.count()).toBe(1);
    });

    it('needs a token and a device name', async () => {
      const token = await google.idToken('test-client');
      await exchange(undefined).expect(400);
      await exchange({}).expect(400);
      await exchange(token, ' ').expect(400);
      await exchange(token, 'x'.repeat(101)).expect(400);
    });
  });

  describe('sessions', () => {
    const HOUR = 60 * 60 * 1000;
    const setTime = (now: number) =>
      vi.useFakeTimers({ toFake: ['Date'], now });

    it('last until 30 days after they were last used', async () => {
      const start = Date.now();
      setTime(start);
      const { token } = await signIn();
      const read = () => api().get('/probe').auth(token, { type: 'bearer' });

      setTime(start + SESSION_LIFETIME_MS - 1000);
      await read().expect(200);
      setTime(start + 2 * SESSION_LIFETIME_MS - 2000);
      await read().expect(200);
      setTime(start + 3 * SESSION_LIFETIME_MS);
      await read().expect(401);
    });

    it('are extended at most once an hour, along with the cookie', async () => {
      const start = Date.now();
      setTime(start);
      const { browser, token } = await signIn();

      setTime(start + HOUR - 1000);
      const early = await browser.get('/probe').expect(200);
      expect(early.headers['set-cookie']).toBeUndefined();
      const before = await prisma.session.findFirstOrThrow();
      expect(before.lastUsedAt.getTime()).toBeLessThan(start + HOUR - 1000);

      setTime(start + HOUR + 1000);
      const later = await browser.get('/probe').expect(200);
      expect(later.headers['set-cookie']?.[0]).toMatch(`session=${token};`);
      expect(await prisma.session.findFirstOrThrow()).toMatchObject({
        lastUsedAt: new Date(start + HOUR + 1000),
        expiresAt: new Date(start + HOUR + 1000 + SESSION_LIFETIME_MS),
      });
    });

    it('do not set a cookie for a bearer token', async () => {
      const { token } = await signIn();
      setTime(Date.now() + 2 * HOUR);
      const response = await api()
        .get('/probe')
        .auth(token, { type: 'bearer' })
        .expect(200);
      expect(response.headers['set-cookie']).toBeUndefined();
    });

    it('can be ended by the request that would extend them', async () => {
      const { browser } = await signIn();
      setTime(Date.now() + 2 * HOUR);
      const response = await browser
        .post('/auth/sign-out')
        .set('Origin', ORIGIN)
        .expect(204);
      // Browsers keep the last cookie with the same name.
      const cookies = response.headers['set-cookie'] as unknown as string[];
      expect(cookies.at(-1)).toMatch(/^session=;/);
      expect(await prisma.session.count()).toBe(0);
    });

    it('makes endpoints private by default', async () => {
      await api()
        .get('/probe')
        .expect(401, { statusCode: 401, message: 'Not signed in' });
      await api().post('/probe').expect(401);
    });

    it('accepts the token as a bearer token', async () => {
      const { token } = await signIn();
      await api().get('/probe').auth(token, { type: 'bearer' }).expect(200);
      await api().post('/probe').auth(token, { type: 'bearer' }).expect(201);
    });

    it('rejects unknown and malformed tokens', async () => {
      await api().get('/probe').auth('unknown', { type: 'bearer' }).expect(401);
      await api().get('/probe').set('Authorization', 'Basic abc').expect(401);
      await api().get('/probe').set('Cookie', 'session=unknown').expect(401);
      await api().get('/probe').set('Cookie', 'session=j:{"a":1}').expect(401);
    });

    it('stores only a hash of the token', async () => {
      const { token } = await signIn();
      const session = await prisma.session.findFirstOrThrow();
      expect(session.tokenHash).toMatch(/^[0-9a-f]{64}$/);
      expect(JSON.stringify(session)).not.toContain(token);
    });

    it('rejects an expired session, and removes it at the next sign-in', async () => {
      const { browser } = await signIn();
      await prisma.session.updateMany({ data: { expiresAt: new Date(0) } });
      await browser.get('/probe').expect(401);
      await signIn();
      expect(await prisma.session.count()).toBe(1);
    });

    it('rejects sessions of a user who is no longer the owner', async () => {
      const { browser } = await signIn();
      await prisma.user.updateMany({ data: { email: 'old@example.com' } });
      await browser.get('/probe').expect(401);
    });

    it('revokes only the current session on sign-out', async () => {
      const first = await signIn();
      const second = await signIn();
      const response = await first.browser
        .post('/auth/sign-out')
        .set('Origin', ORIGIN)
        .expect(204);

      expect(response.headers['set-cookie']?.[0]).toMatch(/^session=;/);
      await api()
        .get('/probe')
        .auth(first.token, { type: 'bearer' })
        .expect(401);
      await second.browser.get('/probe').expect(200);

      const events = await prisma.event.findMany({ orderBy: { id: 'asc' } });
      expect(events.map(({ name, source }) => [name, source])).toEqual([
        ['session.started', 'web'],
        ['session.started', 'web'],
        ['session.ended', 'web'],
      ]);
      const [started, , ended] = events.map(({ data }) => data);
      const { sessionId } = started as { sessionId: string };
      expect(started).toEqual({ sessionId, client: 'web' });
      expect(ended).toEqual({ sessionId, reason: 'signed_out' });
    });
  });

  describe('cross-site requests', () => {
    it('allows changes only from our own origin', async () => {
      const { browser } = await signIn();
      await browser.post('/probe').set('Origin', ORIGIN).expect(201);
      await browser.post('/probe').expect(403);
      await browser.post('/probe').set('Origin', 'null').expect(403);
      await browser
        .post('/probe')
        .set('Origin', 'https://evil.example')
        .expect(403, {
          statusCode: 403,
          message: 'Cross-site request rejected',
        });
    });
  });
});

it('returns to the sign-in page when Google is unavailable', async () => {
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(GOOGLE_ISSUER)
    .useValue('http://127.0.0.1:1')
    .compile();
  const app: INestApplication<App> = module.createNestApplication({
    logger: false,
  });
  await app.init();
  await request(app.getHttpServer())
    .get('/auth/google')
    .expect(302)
    .expect('Location', rejected('unavailable'));
  await request(app.getHttpServer())
    .post('/auth/google/id-token')
    .send({ idToken: 'token', deviceName: 'My phone' })
    .expect(503);
  await app.close();
});

it('does not blame the token when keys cannot be fetched', async () => {
  const google = await startFakeGoogle();
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(GOOGLE_ISSUER)
    .useValue(google.issuer)
    .compile();
  const app: INestApplication<App> = module.createNestApplication({
    logger: false,
  });
  await app.init();
  // Finds out where the keys are, without fetching them.
  await request(app.getHttpServer()).get('/auth/google').expect(302);
  const idToken = await google.idToken('test-client');
  await google.stop();
  await request(app.getHttpServer())
    .post('/auth/google/id-token')
    .send({ idToken, deviceName: 'My phone' })
    .expect(503);
  await app.close();
});

it('uses secure, host-only cookies over HTTPS', () => {
  const config = new ConfigService<Env, true>({
    PUBLIC_API_URL: 'https://example.com/api',
  });
  const calls: unknown[][] = [];
  const response = { cookie: (...args: unknown[]) => calls.push(args) };
  new AuthCookies(config).setSession(response as never, 'token');
  expect(calls).toEqual([
    [
      '__Host-session',
      'token',
      expect.objectContaining({ secure: true, httpOnly: true, path: '/' }),
    ],
  ]);
});
