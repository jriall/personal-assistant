import { afterEach, describe, expect, it, vi } from 'vitest';
import { googleTraces } from './google-traces.js';

const setEndpoint = (endpoint: string) => {
  vi.stubEnv('OTEL_EXPORTER_OTLP_ENDPOINT', endpoint);
  vi.stubEnv('GOOGLE_CLOUD_PROJECT', 'my-project');
};
const answer = (respond: () => Promise<Response>) =>
  vi.stubGlobal('fetch', vi.fn(respond));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('googleTraces', () => {
  it("adds the project and this container's token for Google", async () => {
    setEndpoint('https://telemetry.googleapis.com');
    answer(() => Promise.resolve(Response.json({ access_token: 'token' })));
    const { attributes, headers } = googleTraces();
    expect(attributes).toEqual({ 'gcp.project_id': 'my-project' });
    expect(await headers?.()).toEqual({ Authorization: 'Bearer token' });
  });

  it.each([
    '',
    'http://localhost:4318',
    'http://telemetry.googleapis.com',
    'https://telemetry.googleapis.com.example.com',
  ])('adds nothing for "%s"', (endpoint) => {
    setEndpoint(endpoint);
    expect(googleTraces()).toEqual({});
  });

  it('asks again after a failure', async () => {
    setEndpoint('https://telemetry.googleapis.com');
    let asked = 0;
    answer(() =>
      ++asked === 1
        ? Promise.reject(new Error('timed out'))
        : Promise.resolve(Response.json({ access_token: 'token' })),
    );
    expect(await googleTraces().headers?.()).toEqual({
      Authorization: 'Bearer token',
    });
  });

  it.each([
    ['cannot be reached', () => Promise.reject(new Error('refused'))],
    ['answers with an error', () => Promise.resolve(new Response('Error'))],
    ['has no token', () => Promise.resolve(Response.json({}))],
  ])('does not fail when the token service %s', async (_case, respond) => {
    setEndpoint('https://telemetry.googleapis.com');
    answer(respond);
    expect(await googleTraces().headers?.()).toEqual({});
  });
});
