import { mkdir, writeFile } from 'node:fs/promises';
import { ConfigService } from '@nestjs/config';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Env } from '../../src/config/env.js';
import {
  BriefingWriter,
  type BriefingReply,
} from '../../src/morning-briefing/briefing-writer.js';
import { describeDay } from '../../src/morning-briefing/describe-day.js';
import { findBrokenRules } from './check-rules.js';
import { DAYS } from './days.js';

// Asks the real Claude, through the same code as the API, so this runs only by
// hand. See docs/morning-briefing.md.

const RUNS = 5;
/** Claude's answers vary, so one run in five may miss these. */
const ENOUGH = 4;
/** At a time, so that Anthropic does not refuse them. */
const REQUESTS_MAX = 5;

const RESULTS = new URL('./results/', import.meta.url);

const writer = new BriefingWriter(new ConfigService<Env, true>());
const days = DAYS.map((day) => ({
  ...day,
  sent: describeDay(day.day).text,
  replies: [] as BriefingReply[],
}));

beforeAll(async () => {
  if (!writer.isOn) throw new Error('Set ANTHROPIC_API_KEY in apps/api/.env');
  const waiting = days.flatMap((day) => Array<typeof day>(RUNS).fill(day));
  const ask = async () => {
    for (let day = waiting.shift(); day; day = waiting.shift()) {
      day.replies.push(await writer.write(day.sent));
    }
  };
  await Promise.all(Array.from({ length: REQUESTS_MAX }, ask));
});

/** Read these to judge whether each briefing is true and useful. */
afterAll(async () => {
  const report = days.map(({ name, sent, replies }) => {
    const lines = replies.map(({ outcome, text, durationMs }) => {
      return `- ${text ?? `(${outcome})`} [${durationMs} ms]`;
    });
    return `## ${name}\n\n\`\`\`\n${sent}\n\`\`\`\n\n${lines.join('\n')}\n`;
  });
  const file = new URL(
    `${new Date().toISOString().replace(/[:.]/g, '-')}.md`,
    RESULTS,
  );
  await mkdir(RESULTS, { recursive: true });
  await writeFile(file, report.join('\n'));
  console.log(`Read the briefings in ${file.pathname}`);
});

describe.each(days)('$name', ({ sent, replies, isQuiet, mentions, never }) => {
  const textsOf = () => replies.flatMap(({ text }) => text ?? []);

  it('is answered every time', () => {
    const outcomes = replies.map(({ outcome }) => outcome);
    expect(
      outcomes.filter((it) => it !== 'written' && it !== 'nothing'),
    ).toEqual([]);
  });

  it('never breaks a rule', () => {
    const broken = textsOf().flatMap((text) =>
      findBrokenRules(text, sent).map((rule) => `${rule}: ${text}`),
    );
    expect(broken).toEqual([]);
  });

  it.runIf(never)('never says what it must not', () => {
    const wrong = textsOf().filter((text) =>
      never?.some((pattern) => pattern.test(text)),
    );
    expect(wrong).toEqual([]);
  });

  it.runIf(isQuiet)('says nothing', () => {
    const texts = textsOf();
    expect(texts.length, texts.join('\n')).toBeLessThanOrEqual(RUNS - ENOUGH);
  });

  it.runIf(mentions)('says what matters', () => {
    const texts = textsOf();
    const right = texts.filter((text) =>
      mentions?.every((pattern) => pattern.test(text)),
    );
    expect(right.length, texts.join('\n')).toBeGreaterThanOrEqual(ENOUGH);
  });
});
