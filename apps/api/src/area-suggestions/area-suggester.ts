import Anthropic from '@anthropic-ai/sdk';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import type { Env } from '../config/env.js';
import { readAnswer, type SuggestedArea, writeRequest } from './prompt.js';

const ANTHROPIC = 'https://api.anthropic.com';

/** After this, the owner has probably moved on, so it does not try again either. */
const TIMEOUT = 4000;

/**
 * What came of asking. Saved in events, so do not rename one:
 * - `suggested`: Claude chose an area.
 * - `none`: Claude decided that no area fits, or that the title says too little.
 * - `declined`: Claude would not answer.
 * - `cut_off`: the answer was longer than allowed.
 * - `unusable`: the answer was not in a known form.
 * - `timed_out`: it took too long.
 * - `failed`: Anthropic could not be reached, or answered with an error.
 */
type Outcome =
  | 'suggested'
  | 'none'
  | 'declined'
  | 'cut_off'
  | 'unusable'
  | 'timed_out'
  | 'failed';

export interface SuggestionReply {
  outcome: Outcome;
  /** Only when one was suggested. */
  areaId: string | null;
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

type Area = SuggestedArea & { id: string };

/**
 * Asks Claude to choose an area. Like `BriefingWriter`, it lets none of the
 * library's errors out, because they can repeat what was sent, and logs only our
 * own words and Anthropic's codes.
 */
@Injectable()
export class AreaSuggester {
  private readonly logger = new Logger(AreaSuggester.name);
  private readonly client: Anthropic | null;

  constructor(config: ConfigService<Env, true>) {
    const isEnabled =
      config.get('AREA_SUGGESTIONS_ENABLED', { infer: true }) === 'true';
    const apiKey = config.get('ANTHROPIC_API_KEY', { infer: true });
    this.client =
      isEnabled && apiKey
        ? new Anthropic({
            apiKey,
            // Otherwise the library takes these from variables of its own.
            authToken: null,
            baseURL:
              config.get('ANTHROPIC_ENDPOINT', { infer: true }) || ANTHROPIC,
            maxRetries: 0,
            timeout: TIMEOUT,
            // Both can record what is sent.
            logLevel: 'off',
            openTelemetry: false,
          })
        : null;
  }

  get isOn(): boolean {
    return this.client !== null;
  }

  /** Never throws because of Anthropic. */
  async suggest(title: string, areas: Area[]): Promise<SuggestionReply> {
    if (!this.client) throw new Error('Area suggestions are off');
    const request = writeRequest(title, areas);
    const start = performance.now();
    const signal = AbortSignal.timeout(TIMEOUT);
    let message: Message | undefined;
    let result: { outcome: Outcome; areaId?: string };
    try {
      const answer: unknown = await this.client.messages.create(request, {
        signal,
      });
      message = Message.safeParse(answer).data;
      result = message ? readMessage(message, areas) : { outcome: 'unusable' };
      if (result.outcome !== 'suggested' && result.outcome !== 'none') {
        this.logger.warn(
          `Claude's suggestion of an area was not used: ${result.outcome}`,
        );
      }
    } catch (error) {
      result = { outcome: signal.aborted ? 'timed_out' : 'failed' };
      this.logger.warn(
        `No area was suggested, because Claude ${signal.aborted ? 'took too long' : describeFailure(error)}`,
      );
    }
    return {
      outcome: result.outcome,
      areaId: result.areaId ?? null,
      model: request.model,
      inputTokens: message?.usage.input_tokens ?? null,
      outputTokens: message?.usage.output_tokens ?? null,
      durationMs: Math.round(performance.now() - start),
    };
  }
}

function readMessage(
  { stop_reason, content }: Message,
  areas: Area[],
): { outcome: Outcome; areaId?: string } {
  if (stop_reason === 'refusal') return { outcome: 'declined' };
  if (stop_reason === 'max_tokens') return { outcome: 'cut_off' };
  if (stop_reason !== 'end_turn') return { outcome: 'unusable' };
  const text = content
    .map((block) => (block.type === 'text' ? (block.text ?? '') : ''))
    .join('');
  const suggestion = readAnswer(text, areas);
  if (suggestion === 'unusable') return { outcome: 'unusable' };
  return suggestion.area
    ? { outcome: 'suggested', areaId: suggestion.area.id }
    : { outcome: 'none' };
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
