import type { ReadableSpan } from '@opentelemetry/sdk-trace';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Attempt } from './claude.js';
import { BRIEFING, startFakeAnthropic } from './fake-anthropic.js';
import { startFakeCalendar } from './fake-calendar.js';
import { LANTERNS, startFakeOpenLibrary } from './fake-open-library.js';
import { startFakeOpenMeteo } from './fake-open-meteo.js';
import { startFakeStorage } from './fake-storage.js';
import { startTracing, stopTracing } from '../src/tracing/tracing.js';

const SECRET = 'Private title';
const CALENDAR_ID = 'private-calendar@example.com';
process.env.CALENDAR_IDS = CALENDAR_ID;

const spans: ReadableSpan[] = [];
await startTracing(
  {
    export: (batch, done) => {
      spans.push(...batch);
      done({ code: 0 });
    },
    shutdown: () => Promise.resolve(),
  },
  10,
);
const google = await startFakeCalendar();
const openMeteo = await startFakeOpenMeteo();
process.env.WEATHER_ENDPOINT = openMeteo.address;
const openLibrary = await startFakeOpenLibrary();
process.env.OPEN_LIBRARY_ENDPOINT = openLibrary.address;
process.env.OPEN_LIBRARY_COVERS_ENDPOINT = openLibrary.address;
const storage = await startFakeStorage();
process.env.IMAGES_ENDPOINT = storage.address;
const anthropic = await startFakeAnthropic();
process.env.ANTHROPIC_API_KEY = 'sk-ant-private';
process.env.ANTHROPIC_ENDPOINT = anthropic.address;
// Imported afterwards, as main.ts does, because it loads the traced libraries.
const { useSignedInApp } = await import('./signed-in-app.js');
const { Logger } = await import('@nestjs/common');
const { CloudLogger } = await import('../src/logging/cloud-logger.js');

/** Waits for a request's own span, which is the last of its trace to finish. */
const traceOf = async (route: string) => {
  const root = await vi.waitFor(() => {
    const found = spans.find(
      (span) =>
        span.kind === 1 && // a request to the API
        span.attributes['http.route'] === route,
    );
    if (!found) throw new Error(`No trace of ${route}`);
    return found;
  });
  const { traceId } = root.spanContext();
  return {
    root,
    all: spans.filter((span) => span.spanContext().traceId === traceId),
  };
};

/** Everything that would be sent, apart from what is the same for all spans. */
const sent = () =>
  JSON.stringify(
    spans.map(({ name, attributes, events, links, status }) => ({
      name,
      attributes,
      events,
      links,
      status,
    })),
  );

// Uses the real libraries, because what they record can change.
describe('tracing', () => {
  const api = useSignedInApp(google.addresses);

  beforeEach(() => {
    spans.length = 0;
  });

  afterAll(stopTracing);
  afterAll(google.stop);
  afterAll(openMeteo.stop);
  afterAll(openLibrary.stop);
  afterAll(storage.stop);
  afterAll(anthropic.stop);

  it('follows a request from its route to the database', async () => {
    await api.send('get', '/tasks').expect(200);
    const { root, all } = await traceOf('/tasks');
    expect(root.name).toBe('GET /tasks');
    const names = all.map(({ name }) => name);
    expect(names).toContain('TasksController.list');
    expect(names).toContain('prisma:client:operation');
    expect(names).toContainEqual(expect.stringMatching(/^pg\.query:SELECT/));
  });

  it('continues a trace that the caller marked as not sampled', async () => {
    const traceId = 'a'.repeat(32);
    await api
      .send('get', '/tasks')
      .set('traceparent', `00-${traceId}-${'b'.repeat(16)}-00`)
      .expect(200);
    const { root } = await traceOf('/tasks');
    expect(root.spanContext().traceId).toBe(traceId);
  });

  it('is linked to by what is logged for Google Cloud', async () => {
    const lines: string[] = [];
    vi.spyOn(process.stderr, 'write').mockImplementation((text) => {
      lines.push(String(text));
      return true;
    });
    Logger.overrideLogger(new CloudLogger('my-project'));
    vi.spyOn(api.prisma, '$transaction').mockImplementationOnce(() => {
      throw new Error('Mistake');
    });
    try {
      await api.send('post', '/tasks', { title: 'Other' }).expect(500);
    } finally {
      vi.restoreAllMocks();
      Logger.overrideLogger(false);
    }
    const { root, all } = await traceOf('/tasks');
    const entry = JSON.parse(lines[0] ?? '') as Record<string, unknown>;
    expect(entry['logging.googleapis.com/trace']).toBe(
      `projects/my-project/traces/${root.spanContext().traceId}`,
    );
    expect(all.map((span) => span.spanContext().spanId)).toContain(
      entry['logging.googleapis.com/spanId'],
    );
  });

  it('leaves out what the user wrote', async () => {
    const { body } = await api
      .send('post', '/tasks', { title: SECRET })
      .expect(201);
    await api
      .send('patch', `/tasks/${body.id}`, { description: SECRET })
      .expect(200);
    await traceOf('/tasks');
    await traceOf('/tasks/:id');
    await api.send('post', '/search', { text: SECRET }).expect(200);
    await traceOf('/search');
    expect(sent()).toContain('INSERT INTO');
    expect(sent()).not.toContain(SECRET);
    expect(sent()).not.toContain(body.id);
  });

  it('leaves out what Claude sends and is sent', async () => {
    const { body } = await api
      .send('post', '/tasks', { title: SECRET })
      .expect(201);
    const attempt = new Attempt(await api.listen(), { token: api.token });
    const tokens = await attempt.connect();
    const call = (name: string, args: object = { id: body.id }) =>
      api
        .sendSignedOut('post', '/mcp')
        .auth(tokens.access_token, { type: 'bearer' })
        .send({
          jsonrpc: '2.0',
          id: 1,
          method: 'tools/call',
          params: { name, arguments: args },
        })
        .set('accept', 'application/json, text/event-stream')
        .expect(200);
    expect((await call('get_task')).text).toContain(SECRET);
    await call('create_task', { title: SECRET, description: SECRET });
    const found = await call('search', { text: SECRET });
    expect(found.text).toContain(body.id);
    await call(SECRET); // not a tool
    await traceOf('/mcp');
    await vi.waitFor(() => expect(sent()).toContain('tools/call get_task'));
    await vi.waitFor(() => expect(sent()).toContain('tools/call search'));
    expect(sent()).not.toContain(tokens.access_token);
    expect(sent()).not.toContain('claude-state');
    expect(sent()).not.toContain(SECRET);
    expect(sent()).not.toContain(body.id);
  });

  it('leaves out links to images', async () => {
    const { body: task } = await api
      .send('post', '/tasks', { title: 'Other' })
      .expect(201);
    const { userId } = await api.prisma.task.findUniqueOrThrow({
      where: { id: task.id },
    });
    const fileKey = crypto.randomUUID();
    await api.prisma.image.create({
      data: {
        id: crypto.randomUUID(),
        userId,
        taskId: task.id,
        fileKey,
        width: 1,
        height: 1,
        sizeBytes: 1,
      },
    });
    const { text } = await api
      .send('get', `/images/links?itemType=task&itemId=${task.id}`)
      .expect(200);
    expect(text).toContain(fileKey);
    await traceOf('/images/links');
    expect(sent()).not.toContain(fileKey);
    expect(sent()).not.toContain('X-Goog');
    expect(sent()).not.toContain(task.id);
  });

  it('leaves out links to attachments, and their names', async () => {
    const { body: task } = await api
      .send('post', '/tasks', { title: 'Other' })
      .expect(201);
    const { id, fileKey } = await api.prisma.attachment.create({
      data: {
        id: crypto.randomUUID(),
        userId: api.ownerId,
        taskId: task.id,
        fileKey: crypto.randomUUID(),
        name: `${SECRET}.pdf`,
        mimeType: 'application/pdf',
        sizeBytes: 1,
      },
    });
    const { headers } = await api
      .send('get', `/attachments/${id}/open`)
      .expect(302);
    expect(headers.location).toContain(fileKey);
    await api.send('get', `/tasks/${task.id}`).expect(200);
    await traceOf('/attachments/:id/open');
    await traceOf('/tasks/:id');
    for (const secret of [fileKey, 'X-Goog', id, SECRET]) {
      expect(sent()).not.toContain(secret);
    }
  });

  it("leaves out the calendar's ID and events", async () => {
    google.events.push({
      id: 'private-event',
      summary: SECRET,
      location: SECRET,
      start: { date: '2026-12-30' },
      end: { date: '2026-12-31' },
    });
    const { text } = await api.send('get', '/calendar').expect(200);
    expect(text).toContain(SECRET);
    const { all } = await traceOf('/calendar');
    // The requests to Google are traced, but only with where they went.
    const port = Number(new URL(google.addresses.calendars).port);
    const requests = all.filter(
      ({ kind, attributes }) =>
        kind === 2 && attributes['server.port'] === port, // sent by the API
    );
    expect(requests).toHaveLength(2);
    expect(sent()).not.toContain('private-');
    expect(sent()).not.toContain(encodeURIComponent(CALENDAR_ID));
    expect(sent()).not.toContain(SECRET);

    // A connection that fails is recorded with its error.
    google.before(() => 'hang up');
    await api.send('get', '/calendar').expect(200);
    await vi.waitFor(() => expect(sent()).toContain('"code":2'));
    expect(sent()).not.toContain('private-');
  });

  it('leaves out what is sent to Claude for the briefing, and the answer', async () => {
    google.reset();
    vi.useFakeTimers({
      toFake: ['Date'],
      now: new Date('2027-05-05T09:00:00Z'),
    });
    try {
      const token = await api.signIn(api.ownerId);
      await api.prisma.task.create({
        data: {
          userId: api.ownerId,
          title: SECRET,
          dueDate: new Date('2027-05-05'),
        },
      });
      await api
        .sendSignedOut('get', '/morning-briefing')
        .auth(token, { type: 'bearer' })
        .expect(200, { text: BRIEFING });
    } finally {
      vi.useRealTimers();
    }
    expect(JSON.stringify(anthropic.requests)).toContain(SECRET);
    const { all } = await traceOf('/morning-briefing');
    // Only the plain request, and nothing from Anthropic's own library.
    const port = Number(new URL(anthropic.address).port);
    const requests = all.filter(
      ({ kind, attributes }) =>
        kind === 2 && attributes['server.port'] === port, // sent by the API
    );
    expect(requests).toHaveLength(1);
    const libraries = all.map((span) => span.instrumentationScope.name);
    expect(libraries.join()).not.toMatch(/anthropic/i);
    expect(sent()).not.toMatch(/anthropic|claude-haiku|gen_ai/i);
    expect(sent()).not.toContain(SECRET);
    expect(sent()).not.toContain(BRIEFING);
    expect(sent()).not.toContain('sk-ant-private');
  });

  it('leaves out where the user is, even from the request to Open-Meteo', async () => {
    const location = { latitude: 48.8567, longitude: 2.3508 };
    await api.send('post', '/weather', location).expect(200);
    openMeteo.answer((response) => response.destroy());
    await api.send('post', '/weather', location).expect(503);
    openMeteo.reset();
    await api
      .send('post', '/weather', { ...location, latitude: 148.8567 })
      .expect(400);
    // Its own request is in the trace, so what it says has been checked.
    await vi.waitFor(() => {
      const outgoing = spans.filter(
        ({ kind, attributes }) =>
          kind === 2 && // a request from the API
          attributes['server.port'] === Number(new URL(openMeteo.address).port),
      );
      expect(outgoing).toHaveLength(2);
      const finished = spans.filter(
        ({ kind, attributes }) =>
          kind === 1 && attributes['http.route'] === '/weather',
      );
      expect(finished).toHaveLength(3);
    });
    expect(sent()).toContain('"server.address":"localhost"');
    expect(sent()).not.toMatch(/48\.8|48\.9|2\.35|2\.4|latitude|longitude/);
  });

  it('leaves out which books the user has, even from requests to Open Library', async () => {
    const [author] = LANTERNS.author_name ?? [];
    const { body } = await api
      .send('post', '/books', { title: LANTERNS.title, author })
      .expect(201);
    await api.send('post', `/books/${body.id}/find-cover`).expect(200);
    const { root } = await traceOf('/books/:id/find-cover');
    expect(root.name).toBe('POST /books/:id/find-cover');
    // Its own requests are in the trace, so what they say has been checked.
    const port = Number(new URL(openLibrary.address).port);
    const outgoing = spans.filter(
      ({ kind, attributes }) =>
        kind === 2 && attributes['server.port'] === port,
    );
    expect(outgoing).toHaveLength(2);
    expect(sent()).not.toMatch(/lantern|ellwood|search\.json|101-L/i);
    expect(sent()).not.toContain(body.id);
  });

  it('leaves out codes from Google and other queries', async () => {
    await api.sendSignedOut(
      'get',
      '/auth/google/callback?code=secret-code&state=secret-state',
    );
    await traceOf('/auth/google/callback');
    expect(sent()).not.toContain('secret-');
  });

  it("leaves out errors' messages", async () => {
    // As Prisma's can, the message repeats what the user wrote.
    vi.spyOn(api.prisma, '$transaction').mockImplementationOnce(() => {
      throw new Error(`Invalid value: ${SECRET}`);
    });
    await api.send('post', '/tasks', { title: 'Other' }).expect(500);
    const { root } = await traceOf('/tasks');
    expect(root.status.code).toBe(2); // an error
    expect(sent()).toContain('"exception.type":"Error"');
    expect(sent()).not.toContain(SECRET);
  });

  it('leaves out health checks, including their queries', async () => {
    await api.sendSignedOut('get', '/health/ready').expect(200);
    await api.send('get', '/tasks').expect(200);
    await traceOf('/tasks');
    expect(sent()).not.toContain('HealthController');
    expect(sent()).not.toContain('SELECT 1');
  });
});
