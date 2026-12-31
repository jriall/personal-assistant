import { afterEach, expect, it, vi } from 'vitest';
import { useSignedInApp } from './signed-in-app.js';

const app = useSignedInApp();

afterEach(() => vi.useRealTimers());

it('has no briefing without a key', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-05-05T09:00:00Z') });
  const token = await app.signIn(app.ownerId);
  await app.prisma.task.create({
    data: { userId: app.ownerId, title: 'A', dueDate: new Date('2027-05-05') },
  });
  await app
    .sendSignedOut('get', '/morning-briefing')
    .auth(token, { type: 'bearer' })
    .expect(200, { text: null });
  expect(await app.prisma.event.count()).toBe(0);
});

it('has no endpoint for writing it unless an account may use it', () =>
  app.send('post', '/morning-briefing/runs').expect(404));
