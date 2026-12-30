import { expect, it } from 'vitest';
import { useSignedInApp } from './signed-in-app.js';

const app = useSignedInApp();

it('has no events until a calendar is set up', async () => {
  const { body } = await app.send('get', '/calendar').expect(200);
  expect(body).toEqual({ status: 'off', events: [] });
});
