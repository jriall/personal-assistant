import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

/**
 * Which app sent a request, judged by how it signed in. Work that no user asked
 * for is `system`, such as a scheduled check, and so are events that come from
 * the database itself, such as `task.snapshot`.
 */
export type RequestSource = 'web' | 'android' | 'claude' | 'system';

type RequestContext = {
  requestId: string;
  /** As it was sent, so it could be anything. */
  sentTimeZone?: string;
  /** Unknown until a guard has checked who sent the request. */
  source?: RequestSource;
};

const current = new AsyncLocalStorage<RequestContext>();

/** Remembers where each request came from, without passing it to everything. */
export function rememberRequest(
  request: Request,
  _response: Response,
  next: NextFunction,
) {
  const sentTimeZone = request.get('Time-Zone');
  current.run({ requestId: randomUUID(), sentTimeZone }, next);
}

/** Does work that no request asked for, such as a command run by hand. */
export const runAsSystem = <Result>(work: () => Promise<Result>) =>
  current.run({ requestId: randomUUID(), source: 'system' }, work);

/** Throws outside a request, so that the tests find the mistake. */
export function rememberSource(source: RequestSource) {
  const context = current.getStore();
  if (!context) throw new Error('There is no request to remember');
  context.source = source;
}

/**
 * Where the current request came from. Throws if that is not known, so that the
 * tests find the mistake.
 */
export function requestContext() {
  const context = current.getStore();
  if (!context?.source)
    throw new Error('The source of this request is not known');
  const { requestId, sentTimeZone, source } = context;
  // Only checked here, because most requests do not need it.
  return { requestId, source, deviceTimeZone: toTimeZone(sentTimeZone) };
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
