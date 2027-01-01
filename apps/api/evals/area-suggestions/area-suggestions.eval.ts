import { mkdir, readFile, writeFile } from 'node:fs/promises';
import Anthropic from '@anthropic-ai/sdk';
import { expect, it } from 'vitest';
import { chooseModel } from '../mcp/ask-claude.js';
import {
  answerSchema,
  Areas,
  isRight,
  LabelledTasks,
  readAnswer,
  type Result,
  score,
  writePrompt,
} from './suggest.js';

// Asks the real Claude, so this runs only by hand, and only once the owner has
// agreed to that run. It sends everything in the chosen files to Anthropic.
//
// data/ is ignored by Git, because the names of areas and real titles are
// private. It holds areas.json, and a file for each set of labelled tasks.

const DATA = new URL('./data/', import.meta.url);
const RESULTS = new URL('./results/', import.meta.url);
/** At a time, so that Anthropic does not refuse them. */
const REQUESTS_MAX = 5;
/** Leaves room for thinking, which counts towards it. */
const TOKENS_MAX = 2000;

const TASKS = process.env.EVALS_TASKS ?? 'synthetic';
/** The file of areas, to compare descriptions. */
const AREAS = process.env.EVALS_AREAS ?? 'areas';
/** Another set to show Claude as examples. None unless it is chosen. */
const EXAMPLES = process.env.EVALS_EXAMPLES;

async function readData(name: string): Promise<unknown> {
  return JSON.parse(await readFile(new URL(`${name}.json`, DATA), 'utf8'));
}

it(
  'suggests areas',
  async () => {
    if (!process.env.ANTHROPIC_API_KEY) {
      throw new Error('Set ANTHROPIC_API_KEY in apps/api/.env');
    }
    if (EXAMPLES === TASKS) {
      throw new Error('The examples would give away the answers');
    }
    const areas = Areas.parse(await readData(AREAS));
    const tasks = LabelledTasks.parse(await readData(TASKS));
    const examples = EXAMPLES
      ? LabelledTasks.parse(await readData(EXAMPLES))
      : [];
    const names = new Set(areas.map(({ name }) => name));
    const unknown = [...tasks, ...examples]
      .flatMap((task) => task.areas)
      .filter((area) => area !== null && !names.has(area));
    expect(unknown, `areas that are not in ${AREAS}.json`).toEqual([]);

    const model = chooseModel(process.env.EVALS_MODEL ?? 'haiku');
    const client = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY,
      // Otherwise the library takes these from variables of its own.
      authToken: null,
      baseURL: 'https://api.anthropic.com',
      // Both can record what is sent.
      logLevel: 'off',
      openTelemetry: false,
    });
    const system = writePrompt(areas, examples);
    const results: (Result & { answer: string })[] = [];
    const durations: number[] = [];
    let cost = 0;

    const waiting = [...tasks];
    const ask = async () => {
      for (let task = waiting.shift(); task; task = waiting.shift()) {
        const start = performance.now();
        const message = await client.messages.create({
          model: model.id,
          max_tokens: TOKENS_MAX,
          output_config: {
            effort: 'low',
            format: { type: 'json_schema', schema: answerSchema(areas) },
          },
          system,
          messages: [{ role: 'user', content: task.title }],
        });
        durations.push(performance.now() - start);
        cost +=
          (message.usage.input_tokens * model.prices.input +
            message.usage.output_tokens * model.prices.output) /
          1_000_000;
        const text = message.content
          .map((block) => (block.type === 'text' ? block.text : ''))
          .join('');
        results.push({
          task,
          suggestion: readAnswer(text, areas),
          // Shows why one could not be used.
          answer: `${text} (${message.stop_reason})`,
        });
      }
    };
    await Promise.all(Array.from({ length: REQUESTS_MAX }, ask));

    durations.sort((a, b) => a - b);
    const summary = {
      model: model.id,
      areasFrom: AREAS,
      tasksFrom: TASKS,
      examplesFrom: EXAMPLES ?? null,
      ...score(results),
      medianMs: Math.round(durations[Math.floor(durations.length / 2)] ?? 0),
      dollars: Number(cost.toFixed(4)),
    };
    const mistakes = results
      .filter((result) => !isRight(result))
      .map(({ task, ...result }) => ({ ...task, ...result }));
    await mkdir(RESULTS, { recursive: true });
    const file = new URL(
      `${new Date().toISOString().replace(/[:.]/g, '-')}.json`,
      RESULTS,
    );
    await writeFile(
      file,
      JSON.stringify({ summary, system, mistakes }, null, 2),
    );
    console.log(summary, `Read the mistakes in ${file.pathname}`);

    // How accurate is good enough has not been decided, so only this can fail.
    expect(summary.unusable).toBe(0);
  },
  20 * 60 * 1000,
);
