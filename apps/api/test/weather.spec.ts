import * as Sentry from '@sentry/node';
import type { ServerResponse } from 'node:http';
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { startErrorReports } from '../src/errors/error-reports.js';
import { startFakeOpenMeteo } from './fake-open-meteo.js';

const openMeteo = await startFakeOpenMeteo();
process.env.WEATHER_ENDPOINT = openMeteo.address;
// Imported afterwards, because the settings are read when it loads.
const { useSignedInApp } = await import('./signed-in-app.js');
const { Logger } = await import('@nestjs/common');
const { CloudLogger } = await import('../src/logging/cloud-logger.js');

/** The centre of Paris, more exactly than the apps send it. */
const PARIS = { latitude: 48.8567, longitude: 2.3508 };
/** Any part of the location, rounded or not. */
const LOCATION = /48\.8|48\.9|2\.35|2\.4|latitude|longitude/;

const app = useSignedInApp();

beforeEach(() => openMeteo.reset());
afterEach(() => vi.restoreAllMocks());
afterAll(openMeteo.stop);

describe('POST /weather', () => {
  it('says what it is like now, and what will change today', async () => {
    const { body } = await app.send('post', '/weather', PARIS).expect(200);
    expect(body).toEqual({
      temperature: 9,
      condition: 'cloudy',
      isDay: true,
      change: { hour: 16, condition: 'rain' },
    });
  });

  it('rounds the location before sending it on', async () => {
    await app.send('post', '/weather', PARIS).expect(200);
    expect(openMeteo.requests).toHaveLength(1);
    const { pathname, searchParams } = new URL(
      openMeteo.requests[0] ?? '',
      openMeteo.address,
    );
    expect(pathname).toBe('/v1/forecast');
    expect(Object.fromEntries(searchParams)).toEqual({
      latitude: '48.9',
      longitude: '2.4',
      current: 'temperature_2m,weather_code,is_day',
      hourly: 'weather_code',
      forecast_days: '2',
      timezone: 'auto',
    });
  });

  it.each([
    { latitude: 91, longitude: 0 },
    { latitude: 0, longitude: -181 },
    { latitude: '48.9', longitude: 2.4 },
    { latitude: null, longitude: 2.4 },
    { latitude: 48.9 },
    {},
    { ...PARIS, name: 'Paris' },
  ])('refuses %j', async (location) => {
    await app.send('post', '/weather', location).expect(400);
    expect(openMeteo.requests).toEqual([]);
  });

  it('is only for the signed-in user', async () => {
    await app.sendSignedOut('post', '/weather').send(PARIS).expect(401);
    expect(openMeteo.requests).toEqual([]);
  });

  it('records no event', async () => {
    await app.send('post', '/weather', PARIS).expect(200);
    expect(await app.prisma.event.count()).toBe(0);
  });
});

/** Ways for Open-Meteo to fail, some of which repeat the location. */
const failures: [string, (response: ServerResponse) => unknown][] = [
  [
    'refuses',
    (response) =>
      response
        .writeHead(400)
        .end(JSON.stringify({ error: true, reason: 'latitude=48.9' })),
  ],
  ['is broken', (response) => response.writeHead(500).end('48.9')],
  ['closes the connection', (response) => response.destroy()],
  ['does not send JSON', (response) => response.end('latitude 48.9')],
  [
    'leaves something out',
    (response) => response.end(JSON.stringify({ latitude: 48.9 })),
  ],
];

/** Leaves out when a report was made and sent, which can look like LOCATION. */
const withoutTimes = (key: string, value: unknown) =>
  key === 'sent_at' || key === 'timestamp' ? undefined : value;

describe('when Open-Meteo fails', () => {
  const reports: string[] = [];
  let lines: string[];

  // Uses the real Sentry library, because what it collects can change.
  startErrorReports('https://key@example.com/42');
  Sentry.getClient()?.on('beforeEnvelope', (envelope) => {
    reports.push(JSON.stringify(envelope, withoutTimes));
  });
  // Nothing may leave this computer.
  const transport = Sentry.getClient()?.getTransport();
  if (transport) transport.send = () => Promise.resolve({});

  beforeEach(() => {
    reports.length = 0;
    lines = [];
    for (const stream of [process.stdout, process.stderr]) {
      vi.spyOn(stream, 'write').mockImplementation((text) => {
        lines.push(String(text));
        return true;
      });
    }
    Logger.overrideLogger(new CloudLogger('my-project'));
    // The seconds are 02.482, which LOCATION matches, so that these tests fail
    // if they take the time of a report for a location.
    vi.useFakeTimers({
      toFake: ['Date'],
      now: new Date().setUTCSeconds(2, 482),
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    Logger.overrideLogger(false);
  });
  afterAll(async () => {
    await Sentry.close();
  });

  it.each(failures)(
    'and %s, says only that, without the location',
    async (_case, answer) => {
      openMeteo.answer(answer);
      await app.send('post', '/weather', PARIS).expect(503, {
        statusCode: 503,
        message: 'The weather is not available',
      });
      expect(lines).toHaveLength(1);
      expect(lines[0]).toContain('Open-Meteo ');
      expect(lines[0]).not.toMatch(LOCATION);
      expect(reports).toHaveLength(1);
      expect(reports[0]).toContain('WeatherService');
      expect(reports[0]).not.toMatch(LOCATION);
    },
  );

  it('stops waiting', async () => {
    vi.spyOn(AbortSignal, 'timeout').mockImplementationOnce(() =>
      AbortSignal.abort(new DOMException('Too long', 'TimeoutError')),
    );
    await app.send('post', '/weather', PARIS).expect(503);
    expect(AbortSignal.timeout).toHaveBeenCalledWith(5000);
    expect(lines.join()).toContain('took too long');
  });
});
