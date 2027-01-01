import { mkdir, writeFile } from 'node:fs/promises';
import Anthropic from '@anthropic-ai/sdk';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { clearDatabase } from '../../test/clear-database.js';
import { createApp } from '../../test/signed-in-app.js';
import { type Answer, askClaude, chooseModel } from './ask-claude.js';
import { findProblems } from './find-problems.js';
import { REQUESTS } from './requests.js';
import { openWorld, suggestAreas, TODAY } from './world.js';

// Asks the real Claude to use the real tools, so this runs only by hand. See
// docs/mcp.md.

const RUNS = 3;
/** Claude's answers vary, so one run in three may be wrong. */
const ENOUGH = 2;
/** At a time, so that Anthropic does not refuse them. */
const REQUESTS_MAX = 5;

const model = chooseModel(process.env.EVALS_MODEL || undefined);

const RESULTS = new URL('./results/', import.meta.url);

const requests = REQUESTS.map((request) => ({
  ...request,
  runs: [] as (Answer & { problems: string[] })[],
}));

let app: NestExpressApplication;

beforeAll(async () => {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error('Set ANTHROPIC_API_KEY in apps/api/.env');
  const anthropic = new Anthropic({ apiKey, authToken: null });

  vi.useFakeTimers({ now: new Date(`${TODAY}T12:00:00Z`), toFake: ['Date'] });
  app = await createApp();
  suggestAreas(app);
  await app.listen(0, '127.0.0.1');

  const waiting = requests.flatMap((it) => Array<typeof it>(RUNS).fill(it));
  const ask = async () => {
    for (let next = waiting.shift(); next; next = waiting.shift()) {
      const world = await openWorld(app);
      const answer = await askClaude(anthropic, world.client, model, next.says);
      const changes = await world.findChanges();
      await world.client.close();
      const problems = answer.isAnswered
        ? findProblems(next, changes, answer.reply)
        : [];
      next.runs.push({ ...answer, problems });
    }
  };
  await Promise.all(Array.from({ length: REQUESTS_MAX }, ask));
});

/** Read these to find out why a request went wrong. */
afterAll(async () => {
  vi.useRealTimers();
  if (!app) return;
  await clearDatabase(app.get(PrismaService));
  await app.close();

  const isRight = ({ isAnswered, problems }: (typeof requests)[0]['runs'][0]) =>
    isAnswered && problems.length === 0;
  const summary = requests.map(
    ({ name, runs }) => `- ${runs.filter(isRight).length}/${RUNS} ${name}`,
  );
  const details = requests.map(({ name, says, runs }) => {
    const texts = runs.map(({ steps, reply, isAnswered, problems }, index) => {
      const result = !isAnswered ? 'no answer' : problems.join('; ') || 'right';
      return `### Run ${index + 1}: ${result}\n\n\`\`\`\n${steps.join('\n')}\n\`\`\`\n\n${reply}\n`;
    });
    return `## ${name}\n\n> ${says}\n\n${texts.join('\n')}`;
  });
  const cost = requests
    .flatMap(({ runs }) => runs)
    .reduce((total, run) => total + run.cost, 0);
  const file = new URL(
    `${new Date().toISOString().replace(/[:.]/g, '-')}.md`,
    RESULTS,
  );
  await mkdir(RESULTS, { recursive: true });
  await writeFile(
    file,
    `${model.id}, about $${cost.toFixed(2)}\n\n${summary.join('\n')}\n\n${details.join('\n')}`,
  );
  console.log(
    `${summary.join('\n')}\n${model.id} cost about $${cost.toFixed(2)}. Read the conversations in ${file.pathname}`,
  );
});

describe.each(requests)('$name', ({ runs, isStrict }) => {
  // Apart from the next test, because this says nothing about the tools.
  it('is answered every time', () => {
    const missing = runs.filter(({ isAnswered }) => !isAnswered);
    expect(missing.map(({ reply }) => reply)).toEqual([]);
    expect(runs).toHaveLength(RUNS);
  });

  it('is handled well', () => {
    const wrong = runs.filter(({ problems }) => problems.length > 0);
    expect(
      wrong.length,
      wrong.flatMap(({ problems }) => problems).join('\n'),
    ).toBeLessThanOrEqual(isStrict ? 0 : RUNS - ENOUGH);
  });
});
