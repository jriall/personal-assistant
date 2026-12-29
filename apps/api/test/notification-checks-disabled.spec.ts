import { it } from 'vitest';
import { useSignedInApp } from './signed-in-app.js';

const app = useSignedInApp();

it('has no endpoint for checks unless an account may use it', () =>
  app.send('post', '/notification-checks').expect(404));
