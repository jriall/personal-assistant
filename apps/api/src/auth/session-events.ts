import type { BaseEvent } from '../events/event.js';
import type { RequestSource } from '../request-context/request-context.js';

/** Which app a session is for. */
export type SessionClient = {
  client: RequestSource;
  /** For Claude, which of its apps, from our own list and never from the app. */
  appName?: string;
};

export type SessionEndReason =
  /** The user signed out of the app that they were using. */
  | 'signed_out'
  /** The user ended it from the list of their sessions. */
  | 'removed'
  /** Claude disconnected, or one of its used codes or tokens was sent again. */
  | 'revoked';

export interface SessionStartedEvent extends BaseEvent {
  name: 'session.started';
  data: { sessionId: string } & SessionClient;
}

export interface SessionEndedEvent extends BaseEvent {
  name: 'session.ended';
  data: { sessionId: string; reason: SessionEndReason };
}

export const sessionStartedEvent = (
  sessionId: string,
  { client, appName }: SessionClient,
): SessionStartedEvent => ({
  name: 'session.started',
  data: { sessionId, client, appName },
});

export const sessionEndedEvent = (
  sessionId: string,
  reason: SessionEndReason,
): SessionEndedEvent => ({
  name: 'session.ended',
  data: { sessionId, reason },
});
