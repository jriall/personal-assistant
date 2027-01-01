import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  connectToClaude,
  type Answer,
  type AskClaude,
  type Usage,
} from '../anthropic/claude.js';
import type { Env } from '../config/env.js';
import { PROMPT } from './prompt.js';

const MODEL = 'claude-haiku-5-5';

/** For everything, including trying again. */
const TIMEOUT = 10_000;

/** Leaves room for thinking, which counts towards it. */
const TOKENS_MAX = 4000;

/** The prompt asks for at most 50. Far more means that it was not followed. */
const WORDS_MAX = 80;

/**
 * What came of asking. Saved in events, so do not rename one. The same as for
 * any request to Claude, except that an empty or far too long answer is also
 * `unusable`, and for one that can be read:
 * - `written`: there is a briefing.
 * - `nothing`: there was nothing worth saying.
 */
type Outcome = Exclude<Answer['outcome'], 'answered'> | 'written' | 'nothing';

export interface BriefingReply extends Usage {
  outcome: Outcome;
  /** Only when one was written. */
  text: string | null;
}

/** Asks Claude for the briefing. */
@Injectable()
export class BriefingWriter {
  private readonly logger = new Logger(BriefingWriter.name);
  private readonly ask: AskClaude | null;

  constructor(config: ConfigService<Env, true>) {
    this.ask = connectToClaude(config, { timeout: TIMEOUT, maxRetries: 1 });
  }

  /** Whether there is a key. */
  get isOn(): boolean {
    return this.ask !== null;
  }

  /** Never throws because of Anthropic. */
  async write(day: string): Promise<BriefingReply> {
    if (!this.ask) throw new Error('There is no key for Anthropic');
    const { answer, usage } = await this.ask({
      model: MODEL,
      max_tokens: TOKENS_MAX,
      output_config: { effort: 'medium' },
      system: PROMPT,
      messages: [{ role: 'user', content: day }],
    });
    const result: { outcome: Outcome; text?: string } =
      answer.outcome === 'answered' ? readBriefing(answer.text) : answer;
    const { outcome, text = null } = result;
    if ('reason' in answer) {
      this.logger.warn(`Claude ${answer.reason}`);
    } else if (outcome !== 'written' && outcome !== 'nothing') {
      this.logger.warn(`Claude's briefing was not used: ${outcome}`);
    }
    return { outcome, text, ...usage };
  }
}

function readBriefing(answer: string): { outcome: Outcome; text?: string } {
  const text = answer.trim().replace(/\s+/g, ' ');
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
