import Anthropic from '@anthropic-ai/sdk';
import type { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import type { Env } from '../config/env.js';

// The only file in the API that uses Anthropic's library. Its errors can repeat
// what was sent, so none may leave here.

const ANTHROPIC = 'https://api.anthropic.com';

/**
 * What came of asking. Features save these in events, so do not rename one:
 * - `answered`: Claude finished its answer, which has not been checked.
 * - `declined`: Claude would not answer.
 * - `cut_off`: the answer was longer than allowed.
 * - `unusable`: the answer was not in a known form.
 * - `timed_out`: it took too long.
 * - `failed`: Anthropic could not be reached, or answered with an error.
 */
export type Answer =
  | { outcome: 'answered'; text: string }
  | { outcome: 'declined' | 'cut_off' | 'unusable' }
  | {
      outcome: 'timed_out' | 'failed';
      /** What Claude did, such as "took too long". Safe to log. */
      reason: string;
    };

/** What events say about a request, whatever came of it. */
export interface Usage {
  model: string;
  /** Null when Claude did not say. */
  inputTokens: number | null;
  outputTokens: number | null;
  durationMs: number;
}

export type AskClaude = (
  request: Anthropic.MessageCreateParamsNonStreaming,
) => Promise<{ answer: Answer; usage: Usage }>;

/** The parts of Claude's answer that are used. */
const Message = z.object({
  stop_reason: z.string(),
  // Can begin with its thinking, which is left out.
  content: z.array(z.object({ type: z.string(), text: z.string().optional() })),
  usage: z.object({ input_tokens: z.number(), output_tokens: z.number() }),
});
type Message = z.infer<typeof Message>;

/**
 * Gives a function that asks Claude and never throws because of Anthropic, or
 * null if there is no key.
 */
export function connectToClaude(
  config: ConfigService<Env, true>,
  limits: {
    /** For everything, including trying again, in milliseconds. */
    timeout: number;
    maxRetries: number;
  },
): AskClaude | null {
  const apiKey = config.get('ANTHROPIC_API_KEY', { infer: true });
  if (!apiKey) return null;
  const client = new Anthropic({
    ...limits,
    apiKey,
    // Otherwise the library takes these from variables of its own.
    authToken: null,
    baseURL: config.get('ANTHROPIC_ENDPOINT', { infer: true }) || ANTHROPIC,
    // Both can record what is sent.
    logLevel: 'off',
    openTelemetry: false,
  });
  return async (request) => {
    const start = performance.now();
    // Also ends the wait before trying again.
    const signal = AbortSignal.timeout(limits.timeout);
    let message: Message | undefined;
    let answer: Answer;
    try {
      const reply: unknown = await client.messages.create(request, { signal });
      message = Message.safeParse(reply).data;
      answer = message ? readMessage(message) : { outcome: 'unusable' };
    } catch (error) {
      answer = signal.aborted
        ? { outcome: 'timed_out', reason: 'took too long' }
        : { outcome: 'failed', reason: describeFailure(error) };
    }
    return {
      answer,
      usage: {
        model: request.model,
        inputTokens: message?.usage.input_tokens ?? null,
        outputTokens: message?.usage.output_tokens ?? null,
        durationMs: Math.round(performance.now() - start),
      },
    };
  };
}

function readMessage({ stop_reason, content }: Message): Answer {
  if (stop_reason === 'refusal') return { outcome: 'declined' };
  if (stop_reason === 'max_tokens') return { outcome: 'cut_off' };
  if (stop_reason !== 'end_turn') return { outcome: 'unusable' };
  const text = content
    .map((block) => (block.type === 'text' ? (block.text ?? '') : ''))
    .join('');
  return { outcome: 'answered', text };
}

/** Uses only the status and Anthropic's code for the kind of error. */
function describeFailure(error: unknown): string {
  if (error instanceof Anthropic.APIConnectionError) {
    return 'could not be reached';
  }
  if (error instanceof Anthropic.APIError && error.status) {
    const { status, type } = error as { status: number; type: unknown };
    const isCode = typeof type === 'string' && /^\w+$/.test(type);
    return `answered ${status}${isCode ? ` ${type}` : ''}`;
  }
  return `could not be asked (${error instanceof Error ? error.name : 'unknown error'})`;
}
