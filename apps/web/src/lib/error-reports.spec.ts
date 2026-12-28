// @vitest-environment jsdom
import { ConnectionError } from '@personal-assistant/shared';
import * as Sentry from '@sentry/browser';
import { afterEach, expect, it, vi } from 'vitest';
import { reportError, startErrorReports } from './error-reports';

const SECRET = 'Buy a surprise present';

// Shared by every test, because Sentry keeps the first `fetch` that it finds.
const send = vi.fn<typeof fetch>(async () => new Response());
vi.stubGlobal('fetch', send);

afterEach(async () => {
  await Sentry.close();
  send.mockClear();
});

// Uses Sentry's real library, because what it collects can change.
it('sends an error to our own server, without what the user wrote', async () => {
  startErrorReports('https://key@sentry.test/42');
  document.title = SECRET;
  window.history.replaceState(null, '', `/?search=${encodeURI(SECRET)}`);
  console.log(SECRET);

  reportError(new Error(SECRET, { cause: new TypeError('x is not iterable') }));
  await Sentry.flush();

  expect(send).toHaveBeenCalledOnce();
  const [url, options] = send.mock.calls[0] ?? [];
  expect(url).toBe('/error-reports');
  expect(options?.body).toContain('… is not iterable');
  expect(options?.body).toContain('error-reports.spec');
  expect(options?.body).toContain('"infer_ip":"never"');
  expect(decodeURI(String(options?.body))).not.toContain(SECRET);
});

it('leaves the search out of the page address of an error without a stack', async () => {
  startErrorReports('https://key@sentry.test/42');
  window.history.replaceState(null, '', `/tasks?search=${encodeURI(SECRET)}`);
  // What browsers do when something other than an error is thrown.
  window.dispatchEvent(new ErrorEvent('error', { message: SECRET }));
  await Sentry.flush();

  const body = decodeURI(String(send.mock.calls[0]?.[1]?.body));
  expect(body).toContain('/tasks"');
  expect(body).not.toContain(SECRET);
});

it('does not report problems the user is told about', async () => {
  startErrorReports('https://key@sentry.test/42');
  reportError(new ConnectionError());
  await Sentry.flush();
  expect(send).not.toHaveBeenCalled();
});

it('sends nothing without a DSN', async () => {
  startErrorReports('');
  reportError(new Error());
  await Sentry.flush();
  expect(send).not.toHaveBeenCalled();
});
