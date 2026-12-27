import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from './route';

const send = (headers: Record<string, string> = {}) =>
  POST(
    new Request('http://localhost/error-reports', {
      method: 'POST',
      headers: {
        'Sec-Fetch-Site': 'same-origin',
        'Content-Length': '6',
        Cookie: 'session=secret',
        'X-Forwarded-For': '192.0.2.1',
        ...headers,
      },
      body: 'report',
    }),
  );

const sentry = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', 'https://key@sentry.test/42');
  vi.stubGlobal('fetch', sentry);
  sentry.mockResolvedValue(new Response(null, { status: 200 }));
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  sentry.mockReset();
});

describe('passing on error reports', () => {
  it('sends only the report', async () => {
    expect((await send()).status).toBe(200);
    expect(sentry).toHaveBeenCalledExactlyOnceWith(
      'https://sentry.test/api/42/envelope/?sentry_key=key&sentry_version=7',
      expect.objectContaining({
        headers: { 'Content-Type': 'application/x-sentry-envelope' },
        body: 'report',
      }),
    );
  });

  it('tells the browser when Sentry wants fewer', async () => {
    sentry.mockResolvedValue(new Response(null, { status: 429 }));
    expect((await send()).status).toBe(429);
  });

  it('says when Sentry cannot be reached', async () => {
    sentry.mockRejectedValue(new Error('offline'));
    expect((await send()).status).toBe(502);
  });

  it.each([
    ['another site', { 'Sec-Fetch-Site': 'cross-site' }, 403],
    ['something too large', { 'Content-Length': '200001' }, 413],
    ['something of unknown size', { 'Content-Length': '' }, 413],
  ])('refuses %s', async (_, headers, status) => {
    expect((await send(headers)).status).toBe(status);
    expect(sentry).not.toHaveBeenCalled();
  });

  it('is turned off without a DSN', async () => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', '');
    expect((await send()).status).toBe(404);
    expect(sentry).not.toHaveBeenCalled();
  });
});
