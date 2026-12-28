import { AsyncLocalStorage } from 'node:async_hooks';
import type { NextFunction, Request, Response } from 'express';

const current = new AsyncLocalStorage<string | undefined>();

/**
 * Remembers the trace ID that Cloud Run gives each request, so that it can be
 * logged. Works whether or not the API records traces itself.
 */
export function rememberTrace(
  request: Request,
  _response: Response,
  next: NextFunction,
) {
  // Such as 7fbbb0ff15c19668f92de7cdc19913ce/123;o=1
  const header = request.get('X-Cloud-Trace-Context');
  current.run(/^[0-9a-f]{32}(?![^/;])/.exec(header ?? '')?.[0], next);
}

/** The trace ID of the request being handled, if there is one. */
export const currentTraceId = () => current.getStore();
