import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

/** Which app a change came from, judged by how it signed in. */
export type EventSource = 'web' | 'android' | 'claude';

type RequestContext = {
  requestId: string;
  timeZone: string | null;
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
  const timeZone = toTimeZone(request.get('Time-Zone'));
  current.run({ requestId: randomUUID(), timeZone }, next);
}

export function rememberSource(source: EventSource) {
  const context = current.getStore();
  if (context) context.source = source;
}

/**
 * Throws if any of it is missing, so that a mistake is found by the tests and
 * does not leave gaps in the events.
 */
export function requestContext(): Required<RequestContext> {
  const context = current.getStore();
  if (!context?.source) throw new Error('Events need to know their source');
  return { ...context, source: context.source };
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
