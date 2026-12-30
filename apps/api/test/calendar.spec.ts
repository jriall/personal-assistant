import { Logger } from '@nestjs/common';
import { afterAll, afterEach, beforeEach, expect, it, vi } from 'vitest';
import { startFakeCalendar } from './fake-calendar.js';

const CALENDAR_ID = 'private-calendar@example.com';
process.env.CALENDAR_IDS = `${CALENDAR_ID}, second-private-calendar@example.com`;
const google = await startFakeCalendar();
// Imported afterwards, because the settings are read when it loads.
const { useSignedInApp } = await import('./signed-in-app.js');

const app = useSignedInApp(google.addresses);

const dentist = {
  id: 'dentist',
  status: 'confirmed',
  summary: 'Dentist',
  location: 'High Street',
  start: { dateTime: '2026-07-01T09:30:00+01:00', timeZone: 'Europe/London' },
  end: { dateTime: '2026-07-01T10:00:00+01:00', timeZone: 'Europe/London' },
};
const get = async () => (await app.send('get', '/calendar').expect(200)).body;
const titles = async () => {
  const { events } = (await get()) as { events: { title: string }[] };
  return events.map(({ title }) => title);
};

beforeEach(() => google.reset());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});
afterAll(google.stop);

it('gives the times of events in UTC, and the first and last of whole days', async () => {
  google.events.push(dentist, {
    id: 'camping',
    summary: ' Camping ',
    start: { date: '2026-07-03' },
    end: { date: '2026-07-06' }, // the day after
  });
  const response = await app.send('get', '/calendar').expect(200);
  expect(response.body).toEqual({
    status: 'on',
    events: [
      {
        id: 'dentist',
        title: 'Dentist',
        isOwn: true,
        location: 'High Street',
        startsAt: '2026-07-01T08:30:00.000Z',
        endsAt: '2026-07-01T09:00:00.000Z',
        startsOn: null,
        endsOn: null,
      },
      {
        id: 'camping',
        title: 'Camping',
        isOwn: true,
        location: null,
        startsAt: null,
        endsAt: null,
        startsOn: '2026-07-03',
        endsOn: '2026-07-05',
      },
    ],
  });
  // Not even by the browser.
  expect(response.headers['cache-control']).toBe('no-store');
});

it('asks as the API’s own account, only to read, for the days around the user’s today', async () => {
  // Already 1 July in London.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-06-30T23:30:00Z') });
  // Sessions last from the real time, so sign in again.
  const token = await app.signIn(app.ownerId);
  await app.sendSignedOut('get', '/calendar').auth(token, { type: 'bearer' });
  const [first, ...others] = google.requests;
  const second = others.find(({ url }) =>
    url.pathname.startsWith('/calendars/private'),
  );
  expect(others.map(({ url }) => url.pathname)).toContain(
    '/calendars/second-private-calendar%40example.com/events',
  );
  expect(first?.headers['metadata-flavor']).toBe('Google');
  expect(first?.url.searchParams.get('scopes')).toBe(
    'https://www.googleapis.com/auth/calendar.events.readonly',
  );
  expect(second?.headers.authorization).toBe('Bearer private-token');
  expect(second?.url.pathname).toBe(
    '/calendars/private-calendar%40example.com/events',
  );
  expect(Object.fromEntries(second?.url.searchParams ?? [])).toMatchObject({
    timeMin: '2026-06-30T00:00:00.000Z',
    timeMax: '2026-07-10T00:00:00.000Z',
    singleEvents: 'true', // each time that a recurring event happens
    orderBy: 'startTime',
  });
});

it('puts the events of both calendars in order, each only once, and says whose they are', async () => {
  const at = (hour: number) => ({
    start: { dateTime: `2026-07-01T${hour}:00:00Z` },
    end: { dateTime: `2026-07-01T${hour}:30:00Z` },
  });
  const weekly = { summary: 'Choir', iCalUID: 'choir' };
  google.events.push(
    { id: 'a', summary: 'First', ...at(10) },
    { id: 'b', summary: 'Shared', iCalUID: 'shared', ...at(12) },
    { id: 'c', visibility: 'private', iCalUID: 'hidden', ...at(13) },
    { id: 'd1', ...weekly, ...at(14) },
  );
  google.secondEvents.push(
    { id: 'e', summary: 'Second', ...at(11) },
    { id: 'f', summary: 'Shared', iCalUID: 'shared', ...at(12) },
    { id: 'g', summary: 'Not hidden here', iCalUID: 'hidden', ...at(13) },
    // Another time that the same event happens.
    { id: 'd2', ...weekly, ...at(15) },
  );
  const { events } = (await get()) as {
    events: { title: string; isOwn: boolean }[];
  };
  expect(events.map(({ title, isOwn }) => [title, isOwn])).toEqual([
    ['First', true],
    ['Second', false],
    ['Shared', true],
    ['Not hidden here', true],
    ['Choir', true],
    ['Choir', false],
  ]);
});

it('says that it is unavailable when only one calendar fails', async () => {
  const log = vi.spyOn(Logger.prototype, 'error').mockReturnValue();
  google.events.push(dentist);
  google.before((path) =>
    path.startsWith('/calendars/second')
      ? { status: 404, body: '{}' }
      : undefined,
  );
  expect(await get()).toEqual({ status: 'unavailable', events: [] });
  expect(log.mock.calls).toEqual([['Calendar 2 answered 404']]);
});

it('reads every page', async () => {
  for (const summary of ['A', 'B', 'C', 'D', 'E']) {
    google.events.push({ ...dentist, id: summary, summary });
  }
  expect(await titles()).toEqual(['A', 'B', 'C', 'D', 'E']);
});

it('leaves out events that were declined or cancelled, but not by someone else', async () => {
  const reply = (responseStatus: string, self?: boolean) => ({
    ...dentist,
    summary: `${responseStatus} ${self}`,
    attendees: [{ responseStatus, self }],
  });
  google.events.push(
    reply('declined', true),
    reply('accepted', true),
    reply('needsAction', true),
    reply('declined'),
    { ...dentist, status: 'cancelled' },
  );
  expect(await titles()).toEqual([
    'accepted true',
    'needsAction true',
    'declined undefined',
  ]);
});

it('says something for events without a title, and puts addresses on one line', async () => {
  const { id, start, end } = dentist;
  google.events.push(
    { id, start, end, visibility: 'private' },
    { id, start, end },
    { ...dentist, summary: 'Lunch', location: 'Market Hall\n1 Main Road\n' },
  );
  expect(await titles()).toEqual(['Busy', 'No title', 'Lunch']);
  const { events } = (await get()) as { events: { location: string }[] };
  expect(events[2]?.location).toBe('Market Hall, 1 Main Road');
});

it('needs a session', () => app.sendSignedOut('get', '/calendar').expect(401));

it.each([
  [
    'is not shared',
    '/calendars',
    {
      status: 404,
      body: '{"error":{"code":404,"message":"private-message","errors":[{"domain":"global","reason":"notFound"}]}}',
    },
    'Calendar 1 answered 404 notFound',
  ],
  [
    'gives a reason that is not a code',
    '/calendars',
    {
      status: 403,
      body: '{"error":{"errors":[{"reason":"private-calendar@example.com"}]}}',
    },
    'Calendar 1 answered 403',
  ],
  [
    'answers with a page',
    '/calendars',
    { status: 200, body: 'private-page' },
    'Calendar 1 sent an unexpected reply',
  ],
  [
    'sends an event it should not',
    '/calendars',
    {
      status: 200,
      body: '{"items":[{"id":"1","summary":"private-title","start":{}}]}',
    },
    'Calendar 1 sent an unexpected reply',
  ],
  [
    'does not answer',
    '/calendars',
    'hang up' as const,
    'Calendar 1 could not be reached (TypeError)',
  ],
  [
    'gives no token',
    '/token',
    { status: 500, body: '' },
    'The token service answered 500',
  ],
])(
  'says that it is unavailable when Google %s, and logs only why',
  async (_, path, reply, logged) => {
    const log = vi.spyOn(Logger.prototype, 'error').mockReturnValue();
    google.before((asked) =>
      asked.startsWith(path) && !asked.includes('second') ? reply : undefined,
    );
    expect(await get()).toEqual({ status: 'unavailable', events: [] });
    expect(log.mock.calls).toEqual([[logged]]);
    expect(JSON.stringify(log.mock.calls)).not.toContain('private-');
  },
);

it('keeps nothing', async () => {
  google.events.push(dentist);
  expect(await titles()).toEqual(['Dentist']);
  expect(await app.prisma.event.count()).toBe(0);
  google.events.length = 0;
  expect(await titles()).toEqual([]);
});
