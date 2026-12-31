import { Logger } from '@nestjs/common';
import { afterAll, afterEach, beforeEach, expect, it, vi } from 'vitest';
import { hash } from '../src/auth/session.service.js';
import { startFakeFcm } from './fake-fcm.js';

const fcm = await startFakeFcm();
// Read when the app's modules load, so this must come before they do.
vi.stubEnv('FIREBASE_PROJECT_ID', 'push-project');
vi.stubEnv('FCM_ENDPOINT', fcm.address);
const { useSignedInApp } = await import('./signed-in-app.js');

const ADDRESS = 'private-address:APA91b_1';
const app = useSignedInApp();
const save = (address: unknown = ADDRESS) =>
  app.send('put', '/push-address', { address } as object);
const test = async () =>
  (await app.send('post', '/push-address/test').expect(200)).body as object;

const saved = async (token = app.token) =>
  (
    await app.prisma.session.findUniqueOrThrow({
      where: { tokenHash: hash(token) },
    })
  ).pushAddress;
const findEvents = async () =>
  (await app.prisma.event.findMany({ orderBy: { id: 'asc' } })).map(
    ({ name, source, data }) => ({ name, source, data }),
  );

beforeEach(() => fcm.reset());
afterEach(() => {
  vi.restoreAllMocks();
});
afterAll(fcm.stop);

it('needs the Android app to be signed in', async () => {
  await app.sendSignedOut('put', '/push-address').expect(401);
  await app.sendSignedOut('delete', '/push-address').expect(401);
  await app.sendSignedOut('post', '/push-address/test').expect(401);
  await app
    .sendSignedOut('put', '/push-address')
    .set('Cookie', `session=${app.token}`)
    .set('Origin', 'http://localhost:3000')
    .send({ address: ADDRESS })
    .expect(403);
  expect(await saved()).toBeNull();
});

it.each([undefined, '', 'has spaces', 5, 'a'.repeat(4097)])(
  'refuses the address %j',
  async (address) => {
    await app.send('put', '/push-address', { address }).expect(400);
  },
);

it('is turned on and off once each, however often it is sent', async () => {
  await save().expect(204);
  await save().expect(204);
  expect(await saved()).toBe(ADDRESS);
  await save('newer').expect(204);
  expect(await saved()).toBe('newer');
  await app.send('delete', '/push-address').expect(204);
  await app.send('delete', '/push-address').expect(204);
  expect(await saved()).toBeNull();

  const sessionId = expect.any(String);
  const events = await findEvents();
  expect(events).toEqual([
    { name: 'push.turned_on', source: 'android', data: { sessionId } },
    {
      name: 'push.turned_off',
      source: 'android',
      data: { sessionId, reason: 'turned_off' },
    },
  ]);
  expect(JSON.stringify(events)).not.toContain('private');
});

it('moves to the newest session of the same phone', async () => {
  const older = await app.signIn(app.ownerId);
  await app
    .sendSignedOut('put', '/push-address')
    .auth(older, { type: 'bearer' })
    .send({ address: ADDRESS })
    .expect(204);
  await save().expect(204);
  expect(await saved(older)).toBeNull();
  expect(await saved()).toBe(ADDRESS);
  expect(await findEvents()).toMatchObject([
    { name: 'push.turned_on' },
    { name: 'push.turned_off', data: { reason: 'moved' } },
    { name: 'push.turned_on' },
  ]);
});

it('is not in the list of sessions', async () => {
  await save().expect(204);
  const { text } = await app.send('get', '/sessions').expect(200);
  expect(text).not.toContain(ADDRESS);
});

it('sends a test only to this phone, as the API’s own account', async () => {
  const other = await app.signIn(app.ownerId);
  await app.prisma.session.update({
    where: { tokenHash: hash(other) },
    data: { pushAddress: 'another-phone' },
  });
  await save().expect(204);
  expect(await test()).toEqual({ status: 'sent' });

  const [asked] = fcm.tokenRequests;
  expect(asked?.headers['metadata-flavor']).toBe('Google');
  expect(asked?.url.searchParams.get('scopes')).toBe(
    'https://www.googleapis.com/auth/firebase.messaging',
  );
  expect(fcm.requests).toHaveLength(1);
  const [sent] = fcm.requests;
  expect(sent?.url.pathname).toBe('/v1/projects/push-project/messages:send');
  expect(sent?.headers.authorization).toBe('Bearer private-token');
  expect(sent?.message).toEqual({
    token: ADDRESS,
    notification: { title: 'Notifications work on this phone' },
    data: { screen: 'home' },
    android: {
      priority: 'HIGH',
      ttl: expect.stringMatching(/^(300|299)s$/),
      notification: { channel_id: 'habits', tag: 'test' },
    },
  });
});

it('says when notifications are off', async () => {
  expect(await test()).toEqual({ status: 'turned_off' });
  expect(fcm.requests).toEqual([]);
});

it('forgets an address that no longer works', async () => {
  await save().expect(204);
  fcm.answers.set(ADDRESS, { status: 404, errorCode: 'UNREGISTERED' });
  expect(await test()).toEqual({ status: 'turned_off' });
  expect(await saved()).toBeNull();
  expect((await findEvents()).at(-1)).toMatchObject({
    name: 'push.turned_off',
    data: { reason: 'unregistered' },
  });
});

it.each([
  [
    { status: 400, errorCode: 'INVALID_ARGUMENT' },
    'FCM answered 400 INVALID_ARGUMENT',
  ],
  [{ status: 503, errorCode: 'UNAVAILABLE' }, 'FCM answered 503 UNAVAILABLE'],
  // Our own mistake, such as the wrong project, so the address may be fine.
  [{ status: 404 }, 'FCM answered 404'],
  ['hang up' as const, 'FCM could not be reached (TypeError)'],
])('keeps the address when Google answers %j', async (answer, message) => {
  const log = vi.spyOn(Logger.prototype, 'error').mockReturnValue();
  await save().expect(204);
  fcm.answers.set(ADDRESS, answer);
  expect(await test()).toEqual({ status: 'failed' });
  expect(await saved()).toBe(ADDRESS);
  // Without the address, which Google's reply repeats.
  expect(log.mock.calls).toEqual([[message]]);
});
