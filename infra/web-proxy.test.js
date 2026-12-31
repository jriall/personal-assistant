import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';
import proxy from './web-proxy.js';

const env = { CLOUD_RUN_URL: 'https://web.example.run.app' };

/** Stands in for the web app, and returns the requests that reached it. */
function answerWith(/** @type {Response} */ response) {
  const fetched = mock.method(globalThis, 'fetch', () =>
    Promise.resolve(response),
  );
  return () => fetched.mock.calls.map((call) => call.arguments);
}

afterEach(() => mock.restoreAll());

test('forwards a request unchanged, apart from the host', async () => {
  const calls = answerWith(new Response('{}', { status: 201 }));
  const response = await proxy.fetch(
    new Request('https://app.example.com/api/tasks?a=1%202', {
      method: 'POST',
      headers: {
        Cookie: '__Host-session=x',
        Origin: 'https://app.example.com',
      },
      body: 'text',
    }),
    env,
  );

  assert.equal(response.status, 201);
  const [[request, options]] = calls();
  assert.equal(request.url, 'https://web.example.run.app/api/tasks?a=1%202');
  assert.equal(request.method, 'POST');
  assert.equal(request.headers.get('Cookie'), '__Host-session=x');
  assert.equal(request.headers.get('Origin'), 'https://app.example.com');
  assert.equal(await request.text(), 'text');
  assert.deepEqual(options, { redirect: 'manual', cache: 'no-store' });
});

test('only ever forwards to the web app', async () => {
  const calls = answerWith(new Response());
  await proxy.fetch(new Request('https://app.example.com//evil.example/'), env);
  assert.equal(calls()[0][0].url, 'https://web.example.run.app//evil.example/');
});

test('passes on redirects and every cookie', async () => {
  const headers = new Headers({ Location: 'https://accounts.example.com/' });
  headers.append('Set-Cookie', 'a=1');
  headers.append('Set-Cookie', 'b=2');
  answerWith(new Response(null, { status: 302, headers }));
  const response = await proxy.fetch(
    new Request('https://app.example.com/api/auth/google'),
    env,
  );
  assert.equal(response.status, 302);
  assert.equal(
    response.headers.get('Location'),
    'https://accounts.example.com/',
  );
  assert.deepEqual(response.headers.getSetCookie(), ['a=1', 'b=2']);
});

test('stops Cloudflare from changing pages', async () => {
  answerWith(
    new Response('<p>', {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'private, no-store',
      },
    }),
  );
  const { headers } = await proxy.fetch(
    new Request('https://app.example.com/'),
    env,
  );
  assert.equal(headers.get('Cache-Control'), 'private, no-store, no-transform');
  assert.equal(headers.get('Strict-Transport-Security'), 'max-age=31536000');
});

test('sends HTTP to HTTPS without forwarding it', async () => {
  const calls = answerWith(new Response());
  const response = await proxy.fetch(
    new Request('http://app.example.com/tasks?a=1'),
    env,
  );
  assert.equal(response.status, 308);
  assert.equal(
    response.headers.get('Location'),
    'https://app.example.com/tasks?a=1',
  );
  assert.equal(calls().length, 0);
});
