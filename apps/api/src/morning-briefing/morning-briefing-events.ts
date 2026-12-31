import type { BaseEvent } from '../events/event.js';
import type { BriefingReply } from './briefing-writer.js';
import type { DescribedDay } from './describe-day.js';

/**
 * Each time that Claude was asked for a briefing, even if it failed, because the
 * titles were still sent. Never holds what was sent or written.
 */
export interface MorningBriefingRequestedEvent extends BaseEvent {
  name: 'morning_briefing.requested';
  data: {
    outcome: BriefingReply['outcome'];
    model: string;
    eventCount: number;
    birthdayCount: number;
    taskCount: number;
    /** Of the briefing, so 0 unless one was written. */
    textLength: number;
    /** Null when Claude did not say. */
    inputTokens: number | null;
    outputTokens: number | null;
    durationMs: number;
  };
}

export const morningBriefingRequestedEvent = (
  { eventCount, birthdayCount, taskCount }: DescribedDay,
  {
    outcome,
    model,
    text,
    inputTokens,
    outputTokens,
    durationMs,
  }: BriefingReply,
): MorningBriefingRequestedEvent => ({
  name: 'morning_briefing.requested',
  data: {
    outcome,
    model,
    eventCount,
    birthdayCount,
    taskCount,
    textLength: text?.length ?? 0,
    inputTokens,
    outputTokens,
    durationMs,
  },
});
