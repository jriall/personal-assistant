import { isUnexpected, toPrivateReport } from '@personal-assistant/shared';
import * as Sentry from '@sentry/react-native';

/**
 * Sends unexpected errors to Sentry, without what the user wrote. Only the
 * everyday app has a DSN, so development sends nothing.
 *
 * `Sentry.wrap` is not used, because it records what was touched.
 */
export function startErrorReports() {
  const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
  if (!dsn || __DEV__) return;
  Sentry.init({
    dsn,
    beforeSend: toPrivateReport,
    // Crashes in Android's own code do not go through `beforeSend`, so nothing
    // that could be personal may be collected in the first place. Their
    // messages cannot be left out.
    sendDefaultPii: false,
    beforeBreadcrumb: () => null,
    maxBreadcrumbs: 0,
    enableNetworkEventBreadcrumbs: false,
    enableActivityLifecycleBreadcrumbs: false,
    enableAppLifecycleBreadcrumbs: false,
    enableSystemEventBreadcrumbs: false,
    enableAppComponentBreadcrumbs: false,
    attachScreenshot: false,
    attachViewHierarchy: false,
    // Only errors are wanted, not a record of when the app is used.
    enableAutoSessionTracking: false,
  });
}

/** Leaves out problems that the user is told about, such as no connection. */
export const reportError = (error: Error) => {
  if (isUnexpected(error)) Sentry.captureException(error);
};
