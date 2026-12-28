import { ConsoleLogger, type LogLevel } from '@nestjs/common';
import { describeError } from '../errors/describe-error.js';
import { currentTrace } from './request-trace.js';

/** Google Cloud's names for NestJS's levels. */
const SEVERITIES: Record<LogLevel, string> = {
  verbose: 'DEBUG',
  debug: 'DEBUG',
  log: 'INFO',
  warn: 'WARNING',
  error: 'ERROR',
  fatal: 'CRITICAL',
};

/**
 * Writes each log entry as a line of JSON, in the form that Google Cloud
 * understands: https://docs.cloud.google.com/logging/docs/structured-logging
 */
export class CloudLogger extends ConsoleLogger {
  constructor(private readonly project: string) {
    super({ json: true });
  }

  // Lists every field, because by default errors are written out in full, and
  // their messages can repeat what the user wrote.
  protected override printAsJson(
    ...[message, options]: Parameters<ConsoleLogger['printAsJson']>
  ) {
    const { context, logLevel, errorStack, params, error } = options;
    const { traceId, spanId } = currentTrace();
    const entry = this.stringifyJsonLogObject({
      severity: SEVERITIES[logLevel],
      // When only an error was logged, this is its message.
      message:
        error && message === error.message ? describeError(error) : message,
      context,
      stack: errorStack ?? (error && describeError(error)),
      params,
      // Google Cloud shows the entry under its request because of this.
      'logging.googleapis.com/trace':
        traceId && `projects/${this.project}/traces/${traceId}`,
      // The step of the trace that logged it, if the request is being traced.
      'logging.googleapis.com/spanId': spanId,
    });
    process[options.writeStreamType ?? 'stdout'].write(`${entry}\n`);
  }
}
