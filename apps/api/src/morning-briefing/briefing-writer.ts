import Anthropic from '@anthropic-ai/sdk';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import type { Env } from '../config/env.js';
import { PROMPT } from './prompt.js';

const ANTHROPIC = 'https://api.anthropic.com';
const MODEL = 'claude-haiku-5-5';

/** For everything, including trying again. */
const TIMEOUT = 10_000;

/** Leaves room for thinking, which counts towards it. */
const TOKENS_MAX = 4000;

/** The prompt asks for at most 50. Far more means that it was not followed. */
const WORDS_MAX = 80;

/**
 * What came of asking. Saved in events, so do not rename one:
 * - `written`: there is a briefing.
 * - `nothing`: there was nothing worth saying.
 * - `declined`: Claude would not answer.
 * - `cut_off`: the answer was longer than allowed.
 * - `unusable`: the answer was empty, far too long or not in a known form.
 * - `timed_out`: it took too long.
 * - `failed`: Anthropic could not be reached, or answered with an error.
 */
type Outcome =
  | 'written'
  | 'nothing'
  | 'declined'
  | 'cut_off'
  | 'unusable'
  | 'timed_out'
  | 'failed';

export interface BriefingReply {
  outcome: Outcome;
  /** Only when one was written. */
  text: string | null;
  model: string;
  inputTokens: number | null;
  outputTokens: number | null;
  durationMs: number;
}

/** The parts of Claude's answer that are used. */
const Message = z.object({
  stop_reason: z.string(),
  // Can begin with its thinking, which is left out.
  content: z.array(z.object({ type: z.string(), text: z.string().optional() })),
  usage: z.object({ input_tokens: z.number(), output_tokens: z.number() }),
});
type Message = z.infer<typeof Message>;

/**
 * Asks Claude for the briefing. The only file that uses Anthropic's library. Its
 * errors can repeat what was sent, so none may leave here, and only our own words
 * and Anthropic's codes are logged.
 */
@Injectable()
export class BriefingWriter {
  private readonly logger = new Logger(BriefingWriter.name);
  private readonly client: Anthropic | null;

  constructor(config: ConfigService<Env, true>) {
    const apiKey = config.get('ANTHROPIC_API_KEY', { infer: true });
    this.client = apiKey
      ? new Anthropic({
          apiKey,
          // Otherwise the library takes these from variables of its own.
          authToken: null,
          baseURL:
            config.get('ANTHROPIC_ENDPOINT', { infer: true }) || ANTHROPIC,
          maxRetries: 1,
          timeout: TIMEOUT,
          // Both can record what is sent.
          logLevel: 'off',
          openTelemetry: false,
        })
      : null;
  }

  /** Whether there is a key. */
  get isOn(): boolean {
    return this.client !== null;
  }

  /** Never throws because of Anthropic. */
  async write(day: string): Promise<BriefingReply> {
    if (!this.client) throw new Error('There is no key for Anthropic');
    const start = performance.now();
    const signal = AbortSignal.timeout(TIMEOUT);
    let message: Message | undefined;
    let result: { outcome: Outcome; text?: string };
    try {
      const answer: unknown = await this.client.messages.create(
        {
          model: MODEL,
          max_tokens: TOKENS_MAX,
          output_config: { effort: 'medium' },
          system: PROMPT,
          messages: [{ role: 'user', content: day }],
        },
        // Also ends the wait before trying again.
        { signal },
      );
      message = Message.safeParse(answer).data;
      result = message ? readMessage(message) : { outcome: 'unusable' };
      if (result.outcome !== 'written' && result.outcome !== 'nothing') {
        this.logger.warn(`Claude's briefing was not used: ${result.outcome}`);
      }
    } catch (error) {
      result = { outcome: signal.aborted ? 'timed_out' : 'failed' };
      this.logger.warn(
        `Claude ${signal.aborted ? 'took too long' : describeFailure(error)}`,
      );
    }
    return {
      outcome: result.outcome,
      text: result.text ?? null,
      model: MODEL,
      inputTokens: message?.usage.input_tokens ?? null,
      outputTokens: message?.usage.output_tokens ?? null,
      durationMs: Math.round(performance.now() - start),
    };
  }
}

function readMessage({ stop_reason, content }: Message): {
  outcome: Outcome;
  text?: string;
} {
  if (stop_reason === 'refusal') return { outcome: 'declined' };
  if (stop_reason === 'max_tokens') return { outcome: 'cut_off' };
  if (stop_reason !== 'end_turn') return { outcome: 'unusable' };
  const text = content
    .map((block) => (block.type === 'text' ? (block.text ?? '') : ''))
    .join('')
    .trim()
    .replace(/\s+/g, ' ');
  // Sometimes it explains why as well, or says so in a few words of its own. One
  // with a time, a name or a second part may be useful, so that is kept.
  if (/\bNOTHING\b|^Nothing( [a-z'’]+){0,7}\.?$/.test(text)) {
    return { outcome: 'nothing' };
  }
  if (text === '' || text.split(' ').length > WORDS_MAX) {
    return { outcome: 'unusable' };
  }
  return { outcome: 'written', text };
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
