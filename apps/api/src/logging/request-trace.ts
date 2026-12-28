import { AsyncLocalStorage } from 'node:async_hooks';
import { trace } from '@opentelemetry/api';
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

/** Where in which trace this is, as far as is known. */
export const currentTrace = (): { traceId?: string; spanId?: string } =>
  trace.getActiveSpan()?.spanContext() ?? { traceId: current.getStore() };
