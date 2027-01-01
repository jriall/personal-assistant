import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  connectToClaude,
  type Answer,
  type AskClaude,
  type Usage,
} from '../anthropic/claude.js';
import type { Env } from '../config/env.js';
import { readAnswer, type SuggestedArea, writeRequest } from './prompt.js';

/** After this, the owner has probably moved on, so it does not try again either. */
const TIMEOUT = 4000;

/**
 * What came of asking. Saved in events, so do not rename one. The same as for
 * any request to Claude, except for an answer that can be read:
 * - `suggested`: Claude chose an area.
 * - `none`: Claude decided that no area fits, or that the title says too little.
 */
type Outcome = Exclude<Answer['outcome'], 'answered'> | 'suggested' | 'none';

export interface SuggestionReply extends Usage {
  outcome: Outcome;
  /** Only when one was suggested. */
  areaId: string | null;
}

type Area = SuggestedArea & { id: string };

/** Asks Claude to choose an area. */
@Injectable()
export class AreaSuggester {
  private readonly logger = new Logger(AreaSuggester.name);
  private readonly ask: AskClaude | null;

  constructor(config: ConfigService<Env, true>) {
    const isEnabled =
      config.get('AREA_SUGGESTIONS_ENABLED', { infer: true }) === 'true';
    this.ask = isEnabled
      ? connectToClaude(config, { timeout: TIMEOUT, maxRetries: 0 })
      : null;
  }

  get isOn(): boolean {
    return this.ask !== null;
  }

  /** Never throws because of Anthropic. */
  async suggest(title: string, areas: Area[]): Promise<SuggestionReply> {
    if (!this.ask) throw new Error('Area suggestions are off');
    const { answer, usage } = await this.ask(writeRequest(title, areas));
    const result: { outcome: Outcome; areaId?: string } =
      answer.outcome === 'answered' ? readArea(answer.text, areas) : answer;
    const { outcome, areaId = null } = result;
    if ('reason' in answer) {
      this.logger.warn(
        `No area was suggested, because Claude ${answer.reason}`,
      );
    } else if (outcome !== 'suggested' && outcome !== 'none') {
      this.logger.warn(
        `Claude's suggestion of an area was not used: ${outcome}`,
      );
    }
    return { outcome, areaId, ...usage };
  }
}

function readArea(
  text: string,
  areas: Area[],
): { outcome: Outcome; areaId?: string } {
  const suggestion = readAnswer(text, areas);
  if (suggestion === 'unusable') return { outcome: 'unusable' };
  return suggestion.area
    ? { outcome: 'suggested', areaId: suggestion.area.id }
    : { outcome: 'none' };
}
