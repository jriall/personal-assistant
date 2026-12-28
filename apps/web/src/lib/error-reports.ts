import { isUnexpected, toPrivateReport } from '@personal-assistant/shared';
import * as Sentry from '@sentry/browser';

/** These collect what the user does, or addresses that can hold filters. */
const UNWANTED = [
  'Breadcrumbs',
  'BrowserSession',
  'CultureContext',
  'HttpContext',
];

/**
 * Sends unexpected errors to Sentry, without what the user wrote. Without a DSN,
 * which only the live app is built with, nothing is sent.
 *
 * Next.js passes on errors that stop a page from showing, unless the app adds
 * its own `error.tsx` or `global-error.tsx`, which would have to report them.
 */
export function startErrorReports(dsn = process.env.NEXT_PUBLIC_SENTRY_DSN) {
  if (!dsn) return;
  Sentry.init({
    dsn,
    release: process.env.NEXT_PUBLIC_RELEASE || undefined,
    // Our own server passes reports on, so that the Content Security Policy can
    // keep to one origin. See app/error-reports/route.ts.
    tunnel: '/error-reports',
    beforeSend: toPrivateReport,
    // Stops Sentry working out an IP address from the connection.
    dataCollection: { userInfo: false },
    beforeBreadcrumb: () => null,
    integrations: (defaults) =>
      defaults.filter(({ name }) => !UNWANTED.includes(name)),
    sendClientReports: false,
  });
}

/** Leaves out problems that the user is told about, such as no connection. */
export const reportError = (error: Error) => {
  if (isUnexpected(error)) Sentry.captureException(error);
};
