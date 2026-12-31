import type { BaseEvent } from '../events/event.js';

// Never the phone's push address, which anyone could use to recognise it.

export type PushOffReason =
  /** The user turned notifications off for this phone. */
  | 'turned_off'
  /** The same phone signed in again, so its new session has them instead. */
  | 'moved'
  /** Google said that the address no longer works. */
  | 'unregistered';

/** A session that ends also stops them, which only `session.ended` says. */
export interface PushTurnedOnEvent extends BaseEvent {
  name: 'push.turned_on';
  data: { sessionId: string };
}

export interface PushTurnedOffEvent extends BaseEvent {
  name: 'push.turned_off';
  data: { sessionId: string; reason: PushOffReason };
}

export const pushTurnedOnEvent = (sessionId: string): PushTurnedOnEvent => ({
  name: 'push.turned_on',
  data: { sessionId },
});

export const pushTurnedOffEvent = (
  sessionId: string,
  reason: PushOffReason,
): PushTurnedOffEvent => ({
  name: 'push.turned_off',
  data: { sessionId, reason },
});
