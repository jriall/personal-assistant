import { toPrivateReport } from '@personal-assistant/shared';
import * as Sentry from '@sentry/react-native';
import { startErrorReports } from './error-reports';

jest.mock('@sentry/react-native', () => ({ init: jest.fn() }));

const app = globalThis as unknown as { __DEV__: boolean };

beforeEach(() => {
  app.__DEV__ = false;
  process.env.EXPO_PUBLIC_SENTRY_DSN = 'https://key@sentry.test/1';
});

afterEach(() => {
  app.__DEV__ = true;
  delete process.env.EXPO_PUBLIC_SENTRY_DSN;
  jest.mocked(Sentry.init).mockClear();
});

it('leaves personal data out of what it sends', () => {
  startErrorReports();
  expect(Sentry.init).toHaveBeenCalledWith(
    expect.objectContaining({
      dsn: 'https://key@sentry.test/1',
      beforeSend: toPrivateReport,
      sendDefaultPii: false,
      maxBreadcrumbs: 0,
      attachScreenshot: false,
      attachViewHierarchy: false,
    }),
  );
});

it('sends nothing without a DSN', () => {
  delete process.env.EXPO_PUBLIC_SENTRY_DSN;
  startErrorReports();
  expect(Sentry.init).not.toHaveBeenCalled();
});

it('sends nothing during development', () => {
  app.__DEV__ = true;
  startErrorReports();
  expect(Sentry.init).not.toHaveBeenCalled();
});
