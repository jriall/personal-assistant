import type Anthropic from '@anthropic-ai/sdk';
import {
  mcpTools,
  type MCPClientLike,
} from '@anthropic-ai/sdk/helpers/beta/mcp';
import type { Client } from '@modelcontextprotocol/client';
import { TODAY } from './world.js';

/**
 * The models to choose from, with US dollars for a million tokens, only to say
 * what a run cost.
 */
export const MODELS = {
  haiku: {
    id: 'claude-haiku-5-5',
    prices: { input: 0.1, cacheWrite: 0.125, cacheRead: 0.01, output: 0.5 },
  },
  sonnet: {
    id: 'claude-sonnet-5-6',
    prices: { input: 2, cacheWrite: 2.5, cacheRead: 0.1, output: 10 },
  },
  opus: {
    id: 'claude-opus-5-6',
    prices: { input: 4, cacheWrite: 5, cacheRead: 0.2, output: 20 },
  },
};
export type Model = (typeof MODELS)[keyof typeof MODELS];

/** The app cannot know which model its user chose in Claude, so this is the one that the owner uses most. */
export function chooseModel(name = 'opus'): Model {
  const model = Object.entries(MODELS).find(([key]) => key === name)?.[1];
  if (!model) {
    throw new Error(`EVALS_MODEL must be ${Object.keys(MODELS).join(', ')}`);
  }
  return model;
}

/** Far more than any of the requests needs. */
const TURNS_MAX = 12;
const TIMEOUT = 3 * 60 * 1000;

/**
 * Claude's own apps have a much longer prompt, which cannot be copied. This has
 * only what they also say and the requests depend on.
 */
const PROMPT = `You are Claude, in a chat app on the user's phone. The user has connected their personal assistant app, which your tools use. Today is ${new Intl.DateTimeFormat(
  'en-GB',
  { dateStyle: 'full', timeZone: 'UTC' },
).format(new Date(TODAY))}.`;

export interface Answer {
  /** Claude's last message, or why there is none. */
  reply: string;
  isAnswered: boolean;
  /** Each tool that it used and what came back, to read afterwards. */
  steps: string[];
  cost: number;
}

/** Asks Claude, and lets it use the tools until it has an answer. */
export async function askClaude(
  anthropic: Anthropic,
  mcp: Client,
  model: Model,
  says: string,
): Promise<Answer> {
  const steps: string[] = [];
  let cost = 0;
  try {
    const { tools } = await mcp.listTools();
    const runner = anthropic.beta.messages.toolRunner(
      {
        model: model.id,
        max_tokens: 16_000,
        output_config: { effort: 'medium' },
        // The tools and prompt are the same each time.
        cache_control: { type: 'ephemeral' },
        system: PROMPT,
        // The library's types are for an older version of the MCP client.
        tools: mcpTools(tools, mcp as unknown as MCPClientLike),
        messages: [{ role: 'user', content: says }],
        max_iterations: TURNS_MAX,
        // Otherwise Anthropic keeps the conversation for a while.
        thread: false,
      },
      { signal: AbortSignal.timeout(TIMEOUT) },
    );
    let last: Anthropic.Beta.BetaMessage | undefined;
    for await (const message of runner) {
      last = message;
      cost += costOf(message.usage, model.prices);
      if (message.model !== model.id) {
        throw new Error(`Answered by ${message.model}`);
      }
      for (const block of message.content) {
        if (block.type === 'tool_use') {
          steps.push(`${block.name} ${JSON.stringify(block.input)}`);
        }
      }
      const results = await runner.generateToolResponse();
      if (Array.isArray(results?.content)) {
        steps.push(
          ...results.content.map((result) => `=> ${JSON.stringify(result)}`),
        );
      }
    }
    if (last?.stop_reason !== 'end_turn') {
      throw new Error(`Stopped with ${last?.stop_reason ?? 'nothing'}`);
    }
    const reply = last.content
      .map((block) => (block.type === 'text' ? block.text : ''))
      .join('');
    return { reply, isAnswered: true, steps, cost };
  } catch (error) {
    // Everything here is invented, so the message can be shown.
    return { reply: String(error), isAnswered: false, steps, cost };
  }
}

const costOf = (usage: Anthropic.Beta.BetaUsage, prices: Model['prices']) =>
  (usage.input_tokens * prices.input +
    (usage.cache_creation_input_tokens ?? 0) * prices.cacheWrite +
    (usage.cache_read_input_tokens ?? 0) * prices.cacheRead +
    usage.output_tokens * prices.output) /
  1_000_000;
