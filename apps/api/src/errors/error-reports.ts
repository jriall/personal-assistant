import { HttpException, HttpStatus } from '@nestjs/common';
import * as Sentry from '@sentry/node';

const FLUSH_TIMEOUT = 2000;

/**
 * The parts of JavaScript's own messages that are always the same. The rest can
 * repeat what the user wrote. The apps follow the same rules, in
 * `toPrivateReport`, which cannot be used here because it is not compiled.
 */
const SAFE_PHRASES = [
  'of undefined',
  'of null',
  'is not a function',
  'is not a constructor',
  'is not iterable',
  'is not defined',
  'Maximum call stack size exceeded',
  'Invalid time value',
  'Invalid array length',
];

/**
 * Sends unexpected errors to Sentry, without what the user wrote. Without a DSN
 * nothing is sent.
 */
export function startErrorReports(dsn: string | undefined, release?: string) {
  if (!dsn) return;
  Sentry.init({
    dsn,
    release,
    // The others collect requests, variables and what was logged.
    defaultIntegrations: false,
    integrations: [
      Sentry.linkedErrorsIntegration(), // includes an error's cause
      Sentry.onUncaughtExceptionIntegration(), // then stops, as Node does
    ],
    beforeSend: toPrivateReport,
    beforeBreadcrumb: () => null,
    sendClientReports: false,
  });
}

/**
 * Reports a failure, unless it is only a request that the API refused. Waits
 * until it has been sent, because Cloud Run may pause the API as soon as it has
 * replied. Never fails.
 */
export async function reportError(error: unknown) {
  const isRefusal =
    error instanceof HttpException &&
    error.getStatus() < Number(HttpStatus.INTERNAL_SERVER_ERROR);
  if (isRefusal || !Sentry.isEnabled()) return;
  Sentry.captureException(error);
  await Sentry.flush(FLUSH_TIMEOUT);
}

function toPrivateMessage(message = '') {
  const phrase = SAFE_PHRASES.find((safe) => message.includes(safe));
  return phrase ? `… ${phrase}` : 'Message left out';
}

/** Copies only what is known to hold nothing personal. */
function toPrivateReport(event: Sentry.ErrorEvent): Sentry.ErrorEvent {
  return {
    type: event.type,
    event_id: event.event_id,
    timestamp: event.timestamp,
    level: event.level,
    platform: event.platform,
    environment: event.environment,
    release: event.release,
    sdk: event.sdk,
    exception: {
      values: event.exception?.values?.map(
        ({ type, value, mechanism, stacktrace }) => ({
          type,
          value: toPrivateMessage(value),
          mechanism: mechanism && {
            type: mechanism.type,
            handled: mechanism.handled,
          },
          stacktrace: stacktrace && {
            frames: stacktrace.frames?.map((frame) => ({
              filename: frame.filename,
              function: frame.function,
              module: frame.module,
              lineno: frame.lineno,
              colno: frame.colno,
              in_app: frame.in_app,
            })),
          },
        }),
      ),
    },
  };
}
