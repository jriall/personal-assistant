import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

/**
 * Which app a change came from, judged by how it signed in. Changes made by hand
 * in the database are recorded as `system`: see docs/images.md.
 */
export type EventSource = 'web' | 'android' | 'claude';

type RequestContext = {
  requestId: string;
  /** As it was sent, so it could be anything. */
  sentTimeZone?: string;
  /** Unknown until a guard has checked who sent the request. */
  source?: EventSource;
};

const current = new AsyncLocalStorage<RequestContext>();

/** Keeps what events say about the request, without passing it to everything. */
export function rememberRequest(
  request: Request,
  _response: Response,
  next: NextFunction,
) {
  const sentTimeZone = request.get('Time-Zone');
  current.run({ requestId: randomUUID(), sentTimeZone }, next);
}

export function rememberSource(source: EventSource) {
  const context = current.getStore();
  if (context) context.source = source;
}

/**
 * Throws if any of it is missing, so that a mistake is found by the tests and
 * does not leave gaps in the events.
 */
export function requestContext() {
  const context = current.getStore();
  if (!context?.source) throw new Error('Events need to know their source');
  const { requestId, sentTimeZone, source } = context;
  // Only checked here, because most requests do not record anything.
  return { requestId, source, timeZone: toTimeZone(sentTimeZone) };
}

/**
 * Only ever returns the name of a real time zone, whatever was sent. Keeps the
 * name as it is, because the one that Node prefers can change between versions.
 */
export function toTimeZone(value: string | undefined): string | null {
  // JavaScript also accepts offsets such as +08:00, which are not places.
  if (!value || !/^[a-z]/i.test(value)) return null;
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return value;
  } catch {
    return null;
  }
}
