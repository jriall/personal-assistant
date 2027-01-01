import { randomUUID } from 'node:crypto';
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
  reply,
  send as sendReply,
  startFakeAnthropic,
} from './fake-anthropic.js';

const KEY = 'sk-ant-test';
const anthropic = await startFakeAnthropic();
process.env.ANTHROPIC_API_KEY = KEY;
process.env.ANTHROPIC_ENDPOINT = anthropic.address;
process.env.AREA_SUGGESTIONS_ENABLED = 'true';
// Anthropic's library would log what is sent, if it were not told not to.
process.env.ANTHROPIC_LOG = 'debug';
// Imported afterwards, because the settings are read when it loads.
const { useSignedInApp } = await import('./signed-in-app.js');
const { Logger } = await import('@nestjs/common');
const { AreaSuggester } =
  await import('../src/area-suggestions/area-suggester.js');

const app = useSignedInApp();

/** What is written to the console, where Anthropic's library logs. */
const printed = vi.fn();
for (const level of ['debug', 'info', 'log', 'warn', 'error'] as const) {
  console[level] = printed;
}

const TASK_ID = randomUUID();
/** What is logged, which is only ever why there is no suggestion. */
let logged: string[];
let garden: string;

const addArea = async (name: string, more: object = {}) =>
  (
    await app.prisma.area.create({
      data: { userId: app.ownerId, name, ...more },
    })
  ).id;
const request = (input: object = {}) =>
  app.send('post', '/area-suggestions', {
    taskId: TASK_ID,
    title: 'Secret lawn',
    ...input,
  });
const suggest = async (input?: object) => {
  const { body } = await request(input).expect(200);
  return (body as { areaId: string | null }).areaId;
};
const answer = (text: string, stopReason?: string) =>
  anthropic.answer((response) => sendReply(response, reply(text, stopReason)));
const findEvents = () => app.prisma.event.findMany({ orderBy: { id: 'asc' } });

beforeEach(async () => {
  anthropic.reset();
  answer('{"number":1}');
  printed.mockClear();
  logged = [];
  for (const level of ['warn', 'error'] as const) {
    vi.spyOn(Logger.prototype, level).mockImplementation((message: unknown) => {
      logged.push(String(message));
    });
  }
  // Created out of order, because they are sent from A to Z.
  await addArea('Work');
  garden = await addArea('Garden', { description: 'Secret\nshed' });
});
afterEach(() => {
  vi.restoreAllMocks();
  expect(printed).not.toHaveBeenCalled();
});
afterAll(anthropic.stop);

it('suggests the area that Claude chose', async () => {
  const response = await request().expect(200);
  expect(response.body).toEqual({ areaId: garden });
  expect(response.headers['cache-control']).toBe('no-store');
  expect(logged).toEqual([]);
});

it('suggests nothing when Claude answers 0', async () => {
  answer('{"number":0}');
  expect(await suggest()).toBeNull();
  expect(logged).toEqual([]);
  expect(await findEvents()).toMatchObject([
    { data: { outcome: 'none', areaId: null } },
  ]);
});

it("sends only the title and the user's own areas", async () => {
  await addArea('Archived', { archivedAt: new Date() });
  await suggest({ title: '  Secret lawn ' });
  expect(anthropic.requests).toHaveLength(1);
  const [sent] = anthropic.requests;
  expect(sent?.path).toBe('/v1/messages');
  expect(sent?.headers.authorization).toBe(`Bearer ${KEY}`);
  expect(sent?.body).toEqual({
    model: 'claude-haiku-5-5',
    max_tokens: 2000,
    output_config: {
      effort: 'low',
      format: {
        type: 'json_schema',
        schema: {
          type: 'object',
          properties: { number: { type: 'integer', enum: [0, 1, 2] } },
          required: ['number'],
          additionalProperties: false,
        },
      },
    },
    system: expect.stringContaining('\n\n1. Garden: Secret shed\n2. Work\n\n'),
    messages: [{ role: 'user', content: 'Secret lawn' }],
  });
  const everything = JSON.stringify(anthropic.requests);
  for (const text of ['Archived', 'Private', TASK_ID, garden, app.ownerId]) {
    expect(everything).not.toContain(text);
  }
});

it('asks nothing when there are no areas', async () => {
  await app.prisma.area.updateMany({
    where: { userId: app.ownerId },
    data: { archivedAt: new Date() },
  });
  expect(await suggest()).toBeNull();
  expect(anthropic.requests).toEqual([]);
  expect(await findEvents()).toEqual([]);
});

it('asks nothing when it is off', async () => {
  vi.spyOn(app.find(AreaSuggester), 'isOn', 'get').mockReturnValue(false);
  expect(await suggest()).toBeNull();
  expect(anthropic.requests).toEqual([]);
  expect(await findEvents()).toEqual([]);
});

it('is only for a signed-in user', async () => {
  await app
    .sendSignedOut('post', '/area-suggestions')
    .send({ taskId: TASK_ID, title: 'A' })
    .expect(401);
  expect(anthropic.requests).toEqual([]);
});

it.each([
  { title: ' ' },
  { title: 'a'.repeat(501) },
  { title: null },
  { taskId: undefined },
  { taskId: 'Secret' },
])('refuses %j', async (input) => {
  const { body } = await request(input).expect(400);
  expect(JSON.stringify(body)).not.toContain('Secret');
  expect(anthropic.requests).toEqual([]);
});

it('records each request to Claude, without any text', async () => {
  await suggest();
  const [event, ...others] = await findEvents();
  expect(others).toEqual([]);
  expect(event).toMatchObject({
    name: 'area_suggestion.requested',
    source: 'android',
    itemType: null,
    itemId: null,
  });
  expect(event?.data).toEqual({
    taskId: TASK_ID,
    outcome: 'suggested',
    areaId: garden,
    areaCount: 2,
    titleLength: 'Secret lawn'.length,
    promptVersion: 1,
    model: 'claude-haiku-5-5',
    inputTokens: 900,
    outputTokens: 120,
    durationMs: expect.any(Number),
  });
});

/** Repeats what was sent, as a real error can. */
const error = (type: string) =>
  JSON.stringify({ type: 'error', error: { type, message: 'Secret lawn' } });
type Answer = (response: ServerResponse) => unknown;
const notUsed = (outcome: string) =>
  `Claude's suggestion of an area was not used: ${outcome}`;
const failures: [string, Answer, string, string][] = [
  [
    'declines',
    (response) => sendReply(response, reply('Secret', 'refusal')),
    'declined',
    notUsed('declined'),
  ],
  [
    'is cut off',
    (response) => sendReply(response, reply('{"number":1}', 'max_tokens')),
    'cut_off',
    notUsed('cut_off'),
  ],
  [
    'explains instead of choosing',
    (response) => sendReply(response, reply('Secret lawn is Garden')),
    'unusable',
    notUsed('unusable'),
  ],
  [
    'chooses an area that does not exist',
    (response) => sendReply(response, reply('{"number":3}')),
    'unusable',
    notUsed('unusable'),
  ],
  [
    'answers in an unknown form',
    (response) => sendReply(response, '{"content":"Secret lawn"}'),
    'unusable',
    notUsed('unusable'),
  ],
  [
    'is overloaded',
    (response) => sendReply(response, error('overloaded_error'), 529),
    'failed',
    'No area was suggested, because Claude answered 529 overloaded_error',
  ],
  [
    'has an error with an unknown code',
    (response) => sendReply(response, error('Secret lawn'), 400),
    'failed',
    'No area was suggested, because Claude answered 400',
  ],
  [
    'cannot be reached',
    (response) => response.destroy(),
    'failed',
    'No area was suggested, because Claude could not be reached',
  ],
];

describe('when it fails', () => {
  it.each(failures)(
    'because Claude %s, suggests nothing and does not ask again',
    async (_case, respond, outcome, message) => {
      anthropic.answer(respond);
      expect(await suggest()).toBeNull();
      expect(anthropic.requests).toHaveLength(1);
      expect(logged).toEqual([message]);
      const events = await findEvents();
      expect(events).toMatchObject([{ data: { outcome, areaId: null } }]);
      expect(JSON.stringify(events.map(({ data }) => data))).not.toContain(
        'Secret',
      );
    },
  );

  it.each<[string, Answer]>([
    ['answering', () => undefined],
    [
      'finishing its answer',
      (response) => response.writeHead(200).write('{"content":'),
    ],
  ])('stops waiting for Claude after 4 seconds of %s', async (_, respond) => {
    // Shorter here, so that the test is quick.
    const timeout = AbortSignal.timeout.bind(AbortSignal);
    const spy = vi
      .spyOn(AbortSignal, 'timeout')
      .mockImplementation(() => timeout(300));
    anthropic.answer(respond);
    expect(await suggest()).toBeNull();
    expect(spy.mock.calls).toEqual([[4000]]);
    expect(logged).toEqual([
      'No area was suggested, because Claude took too long',
    ]);
    expect(await findEvents()).toMatchObject([
      { data: { outcome: 'timed_out' } },
    ]);
  });

  it('because of a mistake of our own, says so', async () => {
    vi.spyOn(app.prisma.event, 'create').mockRejectedValueOnce(new Error('A'));
    await request().expect(500);
  });
});
