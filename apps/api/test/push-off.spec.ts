import { expect, it } from 'vitest';
import { useSignedInApp } from './signed-in-app.js';

const app = useSignedInApp();

it('has no endpoint for reminders unless an account may use it', () =>
  app.send('post', '/reminders/runs').expect(404));

it('cannot send anything without a Firebase project', async () => {
  await app.send('put', '/push-address', { address: 'a' }).expect(204);
  const { body } = await app.send('post', '/push-address/test').expect(200);
  expect(body).toEqual({ status: 'failed' });
});
