import { beforeEach, describe, expect, it } from 'vitest';
import { UNKNOWN_ID, useSignedInApp } from './signed-in-app.js';

type Session = { id: string; deviceName: string | null; isCurrent: boolean };

describe('sessions', () => {
  const app = useSignedInApp();
  let ownerId: string;
  let otherId: string;

  beforeEach(async () => {
    const find = (email: string) =>
      app.prisma.user.findUniqueOrThrow({ where: { email } });
    ownerId = (await find('owner@example.com')).id;
    otherId = (await find('other@example.com')).id;
  });

  const list = async () => {
    const response = await app.send('get', '/sessions').expect(200);
    return (response.body as { items: Session[] }).items;
  };

  it('need signing in', async () => {
    await app.sendSignedOut('get', '/sessions').expect(401);
    await app.sendSignedOut('delete', `/sessions/${UNKNOWN_ID}`).expect(401);
  });

  it('are listed with the most recently used first, without tokens', async () => {
    await app.signIn(ownerId, 'My phone');
    await app.prisma.session.updateMany({
      where: { deviceName: 'My phone' },
      data: { lastUsedAt: new Date('2026-01-01T00:00:00Z') },
    });
    await app.signIn(otherId, 'Their phone');

    const time = expect.any(String);
    const id = expect.any(String);
    expect(await list()).toEqual([
      {
        id,
        deviceName: null,
        createdAt: time,
        lastUsedAt: time,
        isCurrent: true,
      },
      {
        id,
        deviceName: 'My phone',
        createdAt: time,
        lastUsedAt: '2026-01-01T00:00:00.000Z',
        isCurrent: false,
      },
    ]);
  });

  it('are not listed once they have expired', async () => {
    await app.signIn(ownerId, 'My phone');
    await app.prisma.session.updateMany({
      where: { deviceName: 'My phone' },
      data: { expiresAt: new Date(0) },
    });
    expect(await list()).toHaveLength(1);
  });

  it('can be ended, which signs that device out', async () => {
    const token = await app.signIn(ownerId, 'Lost phone');
    const me = () =>
      app.sendSignedOut('get', '/auth/me').auth(token, { type: 'bearer' });
    await me().expect(200);

    const lost = (await list()).find(({ isCurrent }) => !isCurrent);
    await app.send('delete', `/sessions/${lost?.id}`).expect(204);

    await me().expect(401);
    expect(await list()).toHaveLength(1);
    await app.send('delete', `/sessions/${lost?.id}`).expect(404);
    expect(
      await app.prisma.event.findMany({ orderBy: { id: 'asc' } }),
    ).toMatchObject([
      {
        name: 'session.ended',
        userId: ownerId,
        data: { sessionId: lost?.id, reason: 'removed' },
      },
    ]);
  });

  it("cannot be ended if they are another user's, or do not exist", async () => {
    await app.signIn(otherId, 'Their phone');
    const theirs = await app.prisma.session.findFirstOrThrow({
      where: { userId: otherId },
    });
    await app.send('delete', `/sessions/${theirs.id}`).expect(404);
    await app.send('delete', `/sessions/${UNKNOWN_ID}`).expect(404);
    await app.send('delete', '/sessions/nonsense').expect(400);
    expect(await app.prisma.session.count()).toBe(2);
    expect(await app.prisma.event.count()).toBe(0);
  });
});
