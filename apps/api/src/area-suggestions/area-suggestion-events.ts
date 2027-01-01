import type { BaseEvent } from '../events/event.js';
import type { SuggestionReply } from './area-suggester.js';
import { PROMPT_VERSION } from './prompt.js';

/**
 * Each time that Claude was asked for an area, even if it failed, because the
 * title was still sent. Never holds the title or anything about the areas'
 * text.
 */
export interface AreaSuggestionRequestedEvent extends BaseEvent {
  name: 'area_suggestion.requested';
  data: {
    /**
     * The ID that the task or recurring task will have. Not the event's item,
     * because it does not exist yet and may never be saved.
     */
    taskId: string;
    outcome: SuggestionReply['outcome'];
    /** Null unless one was suggested. */
    areaId: string | null;
    areaCount: number;
    titleLength: number;
    promptVersion: number;
    model: string;
    /** Null when Claude did not say. */
    inputTokens: number | null;
    outputTokens: number | null;
    durationMs: number;
  };
}

export const areaSuggestionRequestedEvent = (
  { taskId, title }: { taskId: string; title: string },
  areaCount: number,
  {
    outcome,
    areaId,
    model,
    inputTokens,
    outputTokens,
    durationMs,
  }: SuggestionReply,
): AreaSuggestionRequestedEvent => ({
  name: 'area_suggestion.requested',
  data: {
    taskId,
    outcome,
    areaId,
    areaCount,
    titleLength: title.length,
    promptVersion: PROMPT_VERSION,
    model,
    inputTokens,
    outputTokens,
    durationMs,
  },
});
