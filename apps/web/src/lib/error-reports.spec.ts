// @vitest-environment jsdom
import * as Sentry from '@sentry/browser';
import { afterEach, expect, it, vi } from 'vitest';
import { reportError, startErrorReports } from './error-reports';

const SECRET = 'Buy a surprise present';

afterEach(async () => {
  await Sentry.close();
  vi.unstubAllGlobals();
});

// Uses Sentry's real library, because what it collects can change.
it('sends an error to our own server, without what the user wrote', async () => {
  const send = vi.fn<typeof fetch>(async () => new Response());
  vi.stubGlobal('fetch', send);
  startErrorReports('https://key@sentry.test/42');
  document.title = SECRET;
  window.history.replaceState(null, '', `/?search=${encodeURI(SECRET)}`);
  console.log(SECRET);

  reportError(new Error(SECRET, { cause: new TypeError('x is not iterable') }));
  await Sentry.flush();

  expect(send).toHaveBeenCalledOnce();
  const [url, options] = send.mock.calls[0] ?? [];
  expect(url).toBe('/error-reports');
  expect(options?.body).toContain('x is not iterable');
  expect(options?.body).toContain('error-reports.spec');
  expect(options?.body).toContain('"infer_ip":"never"');
  expect(decodeURI(String(options?.body))).not.toContain(SECRET);
});

it('sends nothing without a DSN', async () => {
  const send = vi.fn<typeof fetch>();
  vi.stubGlobal('fetch', send);
  startErrorReports('');
  reportError(new Error());
  await Sentry.flush();
  expect(send).not.toHaveBeenCalled();
});
