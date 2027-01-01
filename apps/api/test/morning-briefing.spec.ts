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
import {
  BRIEFING,
  reply,
  send as sendReply,
  startFakeAnthropic,
} from './fake-anthropic.js';
import { startFakeCalendar } from './fake-calendar.js';

const KEY = 'sk-ant-test';
const anthropic = await startFakeAnthropic();
const google = await startFakeCalendar();
process.env.ANTHROPIC_API_KEY = KEY;
process.env.ANTHROPIC_ENDPOINT = anthropic.address;
// Anthropic's library would log what is sent, if it were not told not to.
process.env.ANTHROPIC_LOG = 'debug';
process.env.CALENDAR_IDS = 'private@example.com, second@example.com';
// Imported afterwards, because the settings are read when it loads.
const { useSignedInApp } = await import('./signed-in-app.js');
const { Logger } = await import('@nestjs/common');
const { BirthdaysService } =
  await import('../src/birthdays/birthdays.service.js');
const { MorningBriefingService } =
  await import('../src/morning-briefing/morning-briefing.service.js');

const app = useSignedInApp(google.addresses);

/** What is written to the console, where Anthropic's library logs. */
const printed = vi.fn();
for (const level of ['debug', 'info', 'log', 'warn', 'error'] as const) {
  console[level] = printed;
}

/** What is logged, which is only ever why there is no briefing. */
let logged: string[];
let token: string;

/** Moves to a time in London on Wednesday 5 May 2027. */
async function goTo(time: string, date = '2027-05-05') {
  vi.useFakeTimers({
    toFake: ['Date'],
    now: new Date(`${date}T${time}:00+01:00`),
  });
  // Sessions last from the real time, so sign in again.
  token = await app.signIn(app.ownerId);
}

const request = (timeZone = 'Europe/London') =>
  app
    .sendSignedOut('get', '/morning-briefing')
    .auth(token, { type: 'bearer' })
    .set('Time-Zone', timeZone);
const get = async (timeZone?: string) => {
  const { body } = await request(timeZone).expect(200);
  return (body as { text: string | null }).text;
};
const sentDay = () => anthropic.requests.at(-1)?.body.messages[0]?.content;
const addTask = (title: string, dueDate: string, more: object = {}) =>
  app.prisma.task.create({
    data: {
      userId: app.ownerId,
      title,
      dueDate: new Date(dueDate),
      ...more,
    },
  });
const findEvents = () => app.prisma.event.findMany({ orderBy: { id: 'asc' } });

beforeEach(async () => {
  anthropic.reset();
  google.reset();
  const briefing = app.find(MorningBriefingService);
  briefing['kept'].clear();
  briefing['askedAt'].clear();
  printed.mockClear();
  logged = [];
  for (const level of ['warn', 'error'] as const) {
    vi.spyOn(Logger.prototype, level).mockImplementation((message: unknown) => {
      logged.push(String(message));
    });
  }
  await goTo('05:00');
  // So that there is always something to ask about.
  await addTask('Secret books', '2027-05-06');
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  expect(printed).not.toHaveBeenCalled();
});
afterAll(anthropic.stop);
afterAll(google.stop);

describe('what is sent', () => {
  it('is the titles and times of what is coming up, and nothing else', async () => {
    google.events.push({
      id: 'secret-event-id',
      summary: 'Physio',
      location: 'Secret place',
      start: { dateTime: '2027-05-05T10:00:00+01:00' },
      end: { dateTime: '2027-05-05T11:00:00+01:00' },
    });
    google.secondEvents.push({
      id: 'secret-other-id',
      summary: 'Choir',
      start: { dateTime: '2027-05-05T18:00:00+01:00' },
      end: { dateTime: '2027-05-05T20:00:00+01:00' },
    });
    const userId = app.ownerId;
    const finished = { status: 'done', completedAt: new Date() };
    await addTask('Tax form', '2027-05-01', { description: 'Secret detail' });
    await addTask('Too far', '2027-05-09');
    await addTask('Finished', '2027-05-05', finished);
    await addTask('Archived', '2027-05-05', { archivedAt: new Date() });
    await app.prisma.task.create({ data: { userId, title: 'No date' } });
    await app.prisma.birthday.createMany({
      data: [
        { userId, name: 'Priya', day: 6, month: 5, year: 1990 },
        { userId, name: 'Gone', day: 6, month: 5, archivedAt: new Date() },
      ],
    });
    expect(await get()).toBe(BRIEFING);
    expect(sentDay()).toBe(`Now: Wednesday 05:00
Free today: before 10:00, after 11:00

Events:
- Today, 10:00-11:00, own: "Physio"
- Today, 18:00-20:00, shared: "Choir"

Birthdays:
- Tomorrow: "Priya"

Tasks:
- late, was due Saturday: "Tax form"
- due Tomorrow: "Secret books"`);
    const everything = JSON.stringify(anthropic.requests);
    expect(everything).not.toMatch(
      /Secret (place|detail)|secret-|1990|example\.com|Private/,
    );
    expect(everything).not.toContain(userId);
  });

  it('is one plain request, with the prompt apart from the day', async () => {
    await get();
    expect(anthropic.requests).toHaveLength(1);
    const [sent] = anthropic.requests;
    expect(sent?.path).toBe('/v1/messages');
    expect(sent?.headers.authorization).toBe(`Bearer ${KEY}`);
    expect(sent?.body).toEqual({
      model: 'claude-haiku-5-5',
      max_tokens: 4000,
      output_config: { effort: 'medium' },
      system: expect.stringMatching(/^You write the short morning briefing/),
      messages: [{ role: 'user', content: expect.any(String) }],
    });
  });

  it('leaves out what is over when it is written on a visit', async () => {
    google.events.push({
      id: '1',
      summary: 'Over',
      start: { dateTime: '2027-05-05T09:00:00+01:00' },
      end: { dateTime: '2027-05-05T10:00:00+01:00' },
    });
    await goTo('13:30');
    await get();
    expect(sentDay()).toContain('Now: Wednesday 13:30\nFree today: all day');
    expect(sentDay()).not.toContain('Over');
  });
});

describe('when it is written', () => {
  it('is once a day, however often it is read', async () => {
    const response = await request().expect(200);
    expect(response.body).toEqual({ text: BRIEFING });
    expect(response.headers['cache-control']).toBe('no-store');
    google.requests.length = 0;
    await goTo('17:59');
    await addTask('New', '2027-05-05');
    expect(await get()).toBe(BRIEFING);
    expect(anthropic.requests).toHaveLength(1);
    expect(google.requests).toEqual([]);

    await goTo('05:00', '2027-05-06');
    anthropic.answer((response) => sendReply(response, reply('Another day.')));
    expect(await get()).toBe('Another day.');
    expect(anthropic.requests).toHaveLength(2);
  });

  it.each(['00:00', '04:59', '18:00', '23:59'])(
    'is not at %s',
    async (time) => {
      await goTo(time);
      expect(await get()).toBeNull();
      expect(anthropic.requests).toEqual([]);
      expect(google.requests).toEqual([]);
    },
  );

  it('hides one from earlier in the day from 18:00', async () => {
    expect(await get()).toBe(BRIEFING);
    await goTo('18:00');
    expect(await get()).toBeNull();
  });

  it('is only once for requests at the same time', async () => {
    expect(await Promise.all([get(), get(), get()])).toEqual([
      BRIEFING,
      BRIEFING,
      BRIEFING,
    ]);
    expect(anthropic.requests).toHaveLength(1);
    expect(await findEvents()).toHaveLength(1);
  });

  it('is again in another time zone, with its times', async () => {
    await get();
    expect(await get('Europe/Oslo')).toBe(BRIEFING);
    expect(sentDay()).toContain('Now: Wednesday 06:00');
    expect(anthropic.requests).toHaveLength(2);
    // Each is kept, so that two devices do not keep replacing the other's.
    await get();
    await get('Europe/Oslo');
    expect(anthropic.requests).toHaveLength(2);
    // Not yet 05:00 there.
    expect(await get('America/New_York')).toBeNull();
  });

  it('is kept while it is already the next day elsewhere', async () => {
    await goTo('21:00');
    await get('America/New_York');
    await get('Pacific/Auckland');
    expect(sentDay()).toContain('Now: Thursday 08:00');
    await get('America/New_York');
    expect(anthropic.requests).toHaveLength(2);
  });

  it('is once for a time zone that has two names', async () => {
    await get('Asia/Calcutta');
    await get('Asia/Kolkata');
    expect(anthropic.requests).toHaveLength(1);
  });

  it("uses the user's own time zone if the device sends none", async () => {
    await get('nonsense');
    expect(sentDay()).toContain('Now: Wednesday 05:00');
  });

  it('is only for the signed-in user', () =>
    app.sendSignedOut('get', '/morning-briefing').expect(401));
});

describe('when there is nothing to say', () => {
  it.each([
    'NOTHING',
    'NOTHING.',
    ' Nothing.\n',
    'NOTHING\n\nA quiet day.',
    'Nothing stands out today.',
    'Nothing worth mentioning today.',
  ])('reads %j as no briefing, and keeps that for the day', async (text) => {
    anthropic.answer((response) => sendReply(response, reply(text)));
    expect(await get()).toBeNull();
    expect(await get()).toBeNull();
    expect(anthropic.requests).toHaveLength(1);
    expect(logged).toEqual([]);
    expect(await findEvents()).toMatchObject([
      { data: { outcome: 'nothing', textLength: 0 } },
    ]);
  });

  it('does not ask about an empty day', async () => {
    await app.prisma.task.deleteMany({ where: { userId: app.ownerId } });
    expect(await get()).toBeNull();
    expect(anthropic.requests).toEqual([]);
    expect(await findEvents()).toEqual([]);
  });
});

it('keeps a briefing that only begins with nothing', async () => {
  const text = 'Nothing is planned after 14:00, so do the tax form then.';
  anthropic.answer((response) => sendReply(response, reply(text)));
  expect(await get()).toBe(text);
});

it('puts the text on one line', async () => {
  anthropic.answer((response) =>
    sendReply(response, reply(' One.\n\nTwo  nothing. ')),
  );
  expect(await get()).toBe('One. Two nothing.');
});

it('records each request to Claude, without any text', async () => {
  await get();
  const [event, ...others] = await findEvents();
  expect(others).toEqual([]);
  expect(event).toMatchObject({
    name: 'morning_briefing.requested',
    source: 'android',
    itemType: null,
    itemId: null,
  });
  expect(event?.data).toEqual({
    outcome: 'written',
    model: 'claude-haiku-5-5',
    eventCount: 0,
    birthdayCount: 0,
    taskCount: 1,
    textLength: BRIEFING.length,
    inputTokens: 900,
    outputTokens: 120,
    durationMs: expect.any(Number),
  });
});

/** Repeats what was sent, as a real error can. */
const error = (type: string) =>
  JSON.stringify({ type: 'error', error: { type, message: 'Secret books' } });
type Answer = (response: ServerResponse) => unknown;
const failures: [string, Answer, string, string, number][] = [
  [
    'declines',
    (response) => sendReply(response, reply('Secret books', 'refusal')),
    'declined',
    "Claude's briefing was not used: declined",
    1,
  ],
  [
    'is cut off',
    (response) => sendReply(response, reply('Secret books', 'max_tokens')),
    'cut_off',
    "Claude's briefing was not used: cut_off",
    1,
  ],
  [
    'says nothing',
    (response) => sendReply(response, reply(' ')),
    'unusable',
    "Claude's briefing was not used: unusable",
    1,
  ],
  [
    'says far too much',
    (response) => sendReply(response, reply('Secret books. '.repeat(41))),
    'unusable',
    "Claude's briefing was not used: unusable",
    1,
  ],
  [
    'answers in an unknown form',
    (response) => sendReply(response, '{"content":"Secret books"}'),
    'unusable',
    "Claude's briefing was not used: unusable",
    1,
  ],
  [
    'has run out of credit',
    (response) => sendReply(response, error('invalid_request_error'), 400),
    'failed',
    'Claude answered 400 invalid_request_error',
    1,
  ],
  [
    'has an error with an unknown code',
    (response) => sendReply(response, error('Secret books'), 400),
    'failed',
    'Claude answered 400',
    1,
  ],
  [
    'is overloaded, even when asked again',
    (response) => sendReply(response, error('overloaded_error'), 529),
    'failed',
    'Claude answered 529 overloaded_error',
    2,
  ],
  [
    'cannot be reached, even when asked again',
    (response) => response.destroy(),
    'failed',
    'Claude could not be reached',
    2,
  ],
];

describe('when it fails', () => {
  it.each(failures)(
    'because Claude %s, there is none until a visit 10 minutes later',
    async (_case, answer, outcome, message, requests) => {
      anthropic.answer(answer);
      expect(await get()).toBeNull();
      expect(anthropic.requests).toHaveLength(requests);
      expect(logged).toEqual([message]);
      const events = await findEvents();
      expect(events).toMatchObject([
        { data: { outcome, textLength: 0, taskCount: 1 } },
      ]);
      expect(JSON.stringify(events.map(({ data }) => data))).not.toContain(
        'Secret',
      );

      anthropic.reset();
      await goTo('05:09');
      expect(await get()).toBeNull();
      expect(anthropic.requests).toEqual([]);
      await goTo('05:10');
      expect(await get()).toBe(BRIEFING);
    },
  );

  it('uses the second answer if only the first fails', async () => {
    anthropic.answer((response) => {
      anthropic.answer((next) => sendReply(next, reply(BRIEFING)));
      return sendReply(response, error('overloaded_error'), 529);
    });
    expect(await get()).toBe(BRIEFING);
    expect(anthropic.requests).toHaveLength(2);
    expect(await findEvents()).toHaveLength(1);
    expect(logged).toEqual([]);
  });

  it.each<[string, Answer]>([
    ['answering', () => undefined],
    [
      'finishing its answer',
      (response) => response.writeHead(200).write('{"content":'),
    ],
    [
      'being ready for another request',
      (response) =>
        response.writeHead(529, { 'retry-after': '20' }).end(error('a')),
    ],
  ])('stops waiting for Claude after 10 seconds of %s', async (_, answer) => {
    // Shorter here, so that the test is quick, except the first, which is for
    // the calendar.
    const timeout = AbortSignal.timeout.bind(AbortSignal);
    const spy = vi
      .spyOn(AbortSignal, 'timeout')
      .mockImplementation(() => timeout(300))
      .mockImplementationOnce(timeout);
    anthropic.answer(answer);
    expect(await get()).toBeNull();
    expect(spy.mock.calls).toEqual([[10_000], [10_000]]);
    expect(logged).toEqual(['Claude took too long']);
    expect(await findEvents()).toMatchObject([
      { data: { outcome: 'timed_out' } },
    ]);
  });

  it('waits again after each failure', async () => {
    anthropic.answer((response) => sendReply(response, reply(' ')));
    for (const time of ['05:00', '05:10', '05:19']) {
      await goTo(time);
      expect(await get()).toBeNull();
    }
    expect(anthropic.requests).toHaveLength(2);
  });

  it('because a calendar cannot be read, asks nothing and does not wait', async () => {
    google.before((path) =>
      path.startsWith('/calendars/second')
        ? { status: 500, body: '' }
        : undefined,
    );
    expect(await get()).toBeNull();
    expect(anthropic.requests).toEqual([]);
    expect(await findEvents()).toEqual([]);
    google.reset();
    expect(await get()).toBe(BRIEFING);
  });

  it('because of a mistake after Claude was asked, waits too', async () => {
    vi.spyOn(app.prisma.event, 'create').mockRejectedValueOnce(new Error('A'));
    await request().expect(500);
    expect(await get()).toBeNull();
    expect(anthropic.requests).toHaveLength(1);
    await goTo('05:10');
    expect(await get()).toBe(BRIEFING);
  });

  it('because of a mistake before Claude was asked, does not wait', async () => {
    const birthdays = app.find(BirthdaysService);
    vi.spyOn(birthdays, 'list').mockRejectedValueOnce(new Error('A'));
    await request().expect(500);
    expect(await get()).toBe(BRIEFING);
  });
});
