import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Logger } from '@nestjs/common';
import { ExpressAdapter } from '@nestjs/platform-express';
import type { Express, Response } from 'express';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { DURATION_MAX, limitDuration } from './limit-duration.js';

let server: Server;
let address: string;
/** Resolves with the reply that a request is waiting for. */
let arrived: Promise<Response>;

beforeEach(async () => {
  vi.spyOn(Logger.prototype, 'warn').mockReturnValue(undefined);
  const app = new ExpressAdapter().getInstance<Express>();
  app.use(limitDuration);
  arrived = new Promise((resolve) => {
    app.use((_request, response) => resolve(response));
  });
  server = createServer(app).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  address = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  // Only these, because the server needs the others to work.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  server.closeAllConnections();
  server.close();
});

it.each([
  ['GET', '/tasks'],
  ['PUT', '/images/1'],
  ['GET', '/attachments/1'],
  ['PUT', '/attachments/1/open'],
])('ends %s %s after 30 seconds', async (method, path) => {
  const reply = fetch(address + path, { method });
  const failed = expect(reply).rejects.toThrow();
  const response = await arrived;
  vi.advanceTimersByTime(DURATION_MAX);
  await failed;
  // Whatever was still working on it can finish without another error.
  expect(() => response.json({})).not.toThrow();
});

it('gives adding an attachment longer', async () => {
  const reply = fetch(`${address}/attachments/1`, { method: 'PUT' });
  const response = await arrived;
  vi.advanceTimersByTime(DURATION_MAX * 2);
  response.json({});
  expect((await reply).status).toBe(200);
});

it('does nothing once a request has been answered', async () => {
  const reply = fetch(`${address}/tasks`);
  (await arrived).json({});
  expect((await reply).status).toBe(200);
  await vi.waitFor(() => expect(vi.getTimerCount()).toBe(0));
});
