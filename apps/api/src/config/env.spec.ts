import { describe, expect, it } from 'vitest';
import { validateEnv } from './env.js';

const valid = {
  DATABASE_URL: 'postgresql://user:secret@localhost:5432/app',
  PUBLIC_API_URL: 'http://localhost:3001',
  GOOGLE_CLIENT_ID: 'id',
  GOOGLE_CLIENT_SECRET: 'secret',
  OWNER_EMAIL: 'owner@example.com',
  IMAGES_BUCKET: 'my-images',
  ATTACHMENTS_BUCKET: 'my-attachments',
};

describe('validateEnv', () => {
  it.each([
    ['someone@example.com', false],
    ['scheduler@my-project.iam.gserviceaccount.com', true],
    ['', true],
  ])('checks the account %j for scheduled requests', (account, isValid) => {
    for (const name of [
      'NOTIFICATION_CHECKS_ACCOUNT',
      'MORNING_BRIEFING_ACCOUNT',
      'REMINDERS_ACCOUNT',
      'BOOK_COVERS_ACCOUNT',
    ]) {
      const validate = () => validateEnv({ ...valid, [name]: account });
      if (isValid) expect(validate).not.toThrow();
      else expect(validate).toThrow(name);
    }
  });

  it.each([
    ['example@group.calendar.google.com', true],
    ['', true],
    ['one@example.com,two@example.com', true],
    ['one@example.com, two@example.com', true],
    ['primary', false],
    ['one@example.com two@example.com', false],
    ['one@example.com,', false],
  ])('checks the calendars %j, without repeating them', (ids, isValid) => {
    const validate = () => validateEnv({ ...valid, CALENDAR_IDS: ids });
    if (isValid) expect(validate).not.toThrow();
    else {
      expect(validate).toThrow(/CALENDAR_IDS/);
      expect(validate).not.toThrow(ids);
    }
  });

  it.each([
    ['sk-ant-api03-Ab_1', true],
    ['', true],
    ['sk-ant-api03-Ab_1\n', false],
  ])(
    'checks the key %j for Anthropic, without repeating it',
    (key, isValid) => {
      const validate = () => validateEnv({ ...valid, ANTHROPIC_API_KEY: key });
      if (isValid) expect(validate).not.toThrow();
      else {
        expect(validate).toThrow(/ANTHROPIC_API_KEY/);
        expect(validate).not.toThrow('sk-ant');
      }
    },
  );

  it('only turns on area suggestions with a key for Anthropic', () => {
    const validate = (AREA_SUGGESTIONS_ENABLED: string, key = '') =>
      validateEnv({
        ...valid,
        AREA_SUGGESTIONS_ENABLED,
        ANTHROPIC_API_KEY: key,
      });
    expect(() => validate('')).not.toThrow();
    expect(() => validate('false')).not.toThrow();
    expect(() => validate('true', 'sk-ant-test')).not.toThrow();
    expect(() => validate('true')).toThrow(/needs ANTHROPIC_API_KEY/);
    expect(() => validate('yes', 'sk-ant-test')).toThrow(
      /AREA_SUGGESTIONS_ENABLED must be/,
    );
  });

  it('only accepts a stand-in for Anthropic on plain HTTP', () => {
    const validate = (ANTHROPIC_ENDPOINT: string) => () =>
      validateEnv({ ...valid, ANTHROPIC_ENDPOINT });
    expect(validate('')).not.toThrow();
    expect(validate('http://localhost:4444')).not.toThrow();
    expect(validate('https://example.com')).toThrow(/ANTHROPIC_ENDPOINT/);
  });

  it('only accepts a stand-in for Firebase on plain HTTP', () => {
    const validate = (FCM_ENDPOINT: string) => () =>
      validateEnv({ ...valid, FCM_ENDPOINT });
    expect(validate('')).not.toThrow();
    expect(validate('http://localhost:4444')).not.toThrow();
    expect(validate('https://example.com')).toThrow(/FCM_ENDPOINT/);
  });

  it.each([
    ['', true],
    ['my-project-1', true],
    ['projects/mine', false],
  ])('checks the Firebase project %j', (FIREBASE_PROJECT_ID, isValid) => {
    const validate = () => validateEnv({ ...valid, FIREBASE_PROJECT_ID });
    if (isValid) expect(validate).not.toThrow();
    else expect(validate).toThrow(/FIREBASE_PROJECT_ID/);
  });

  it('applies the default port', () => {
    expect(validateEnv(valid)).toEqual({ ...valid, PORT: 3001 });
  });

  it('converts the port to a number', () => {
    expect(validateEnv({ ...valid, PORT: '8080' }).PORT).toBe(8080);
  });

  it.each(Object.keys(valid))('names %s when it is missing', (name) => {
    expect(() => validateEnv({ ...valid, [name]: undefined })).toThrow(name);
  });

  it.each([
    'http://example.com',
    'http://localhost.example.com',
    'https://example.com/',
  ])('rejects public URL %s', (PUBLIC_API_URL) => {
    expect(() => validateEnv({ ...valid, PUBLIC_API_URL })).toThrow(
      /PUBLIC_API_URL/,
    );
  });

  it.each(['abc', '0', '70000'])('rejects port %s', (PORT) => {
    expect(() => validateEnv({ ...valid, PORT })).toThrow(/PORT/);
  });

  it.each(['', 'gs://my-images', 'My-images'])(
    'rejects bucket %j',
    (IMAGES_BUCKET) => {
      expect(() => validateEnv({ ...valid, IMAGES_BUCKET })).toThrow(
        /IMAGES_BUCKET/,
      );
    },
  );

  it.each([undefined, '', 'http://localhost:4443', 'http://192.168.1.2:4443'])(
    'accepts image storage address %s',
    (IMAGES_ENDPOINT) => {
      expect(validateEnv({ ...valid, IMAGES_ENDPOINT }).IMAGES_ENDPOINT).toBe(
        IMAGES_ENDPOINT,
      );
    },
  );

  it.each(['localhost:4443', 'http://localhost:4443/images'])(
    'rejects image storage address %s',
    (IMAGES_ENDPOINT) => {
      expect(() => validateEnv({ ...valid, IMAGES_ENDPOINT })).toThrow(
        /IMAGES_ENDPOINT/,
      );
    },
  );

  it.each([undefined, '', 'http://localhost:4444'])(
    'accepts weather address %s',
    (WEATHER_ENDPOINT) => {
      expect(validateEnv({ ...valid, WEATHER_ENDPOINT }).WEATHER_ENDPOINT).toBe(
        WEATHER_ENDPOINT,
      );
    },
  );

  it('rejects a weather address with a path', () => {
    expect(() =>
      validateEnv({ ...valid, WEATHER_ENDPOINT: 'http://localhost:4444/v1' }),
    ).toThrow(/WEATHER_ENDPOINT/);
  });

  describe.each([
    'OPEN_LIBRARY_ENDPOINT',
    'OPEN_LIBRARY_COVERS_ENDPOINT',
  ] as const)('%s', (name) => {
    it.each([undefined, '', 'http://localhost:4444'])(
      'accepts %s',
      (address) => {
        expect(validateEnv({ ...valid, [name]: address })[name]).toBe(address);
      },
    );

    it('rejects an address with a path', () => {
      expect(() =>
        validateEnv({ ...valid, [name]: 'http://localhost:4444/search' }),
      ).toThrow(new RegExp(name));
    });
  });

  it.each([undefined, '', 'https://abc123@o1.ingest.de.sentry.io/42'])(
    'accepts Sentry DSN %s',
    (SENTRY_DSN) => {
      expect(validateEnv({ ...valid, SENTRY_DSN }).SENTRY_DSN).toBe(SENTRY_DSN);
    },
  );

  it('rejects something that is not a Sentry DSN', () => {
    expect(() =>
      validateEnv({ ...valid, SENTRY_DSN: 'https://sentry.io' }),
    ).toThrow(/SENTRY_DSN/);
  });

  it.each([undefined, '', 'http://localhost:4318'])(
    'accepts trace address %s',
    (OTEL_EXPORTER_OTLP_ENDPOINT) => {
      expect(
        validateEnv({ ...valid, OTEL_EXPORTER_OTLP_ENDPOINT })
          .OTEL_EXPORTER_OTLP_ENDPOINT,
      ).toBe(OTEL_EXPORTER_OTLP_ENDPOINT);
    },
  );

  it.each(['localhost:4318', 'http://localhost:4318/v1/traces'])(
    'rejects trace address %s',
    (OTEL_EXPORTER_OTLP_ENDPOINT) => {
      expect(() =>
        validateEnv({ ...valid, OTEL_EXPORTER_OTLP_ENDPOINT }),
      ).toThrow(/OTEL_EXPORTER_OTLP_ENDPOINT/);
    },
  );

  it.each([undefined, '', 'my-project-1'])(
    'accepts Google Cloud project %s',
    (GOOGLE_CLOUD_PROJECT) => {
      expect(
        validateEnv({ ...valid, GOOGLE_CLOUD_PROJECT }).GOOGLE_CLOUD_PROJECT,
      ).toBe(GOOGLE_CLOUD_PROJECT);
    },
  );

  it('rejects a Google Cloud project that is not an ID', () => {
    expect(() =>
      validateEnv({ ...valid, GOOGLE_CLOUD_PROJECT: 'projects/mine' }),
    ).toThrow(/GOOGLE_CLOUD_PROJECT/);
  });

  it.each([undefined, '', 'true', 'false'])(
    'accepts %s for MCP_ENABLED',
    (MCP_ENABLED) => {
      expect(validateEnv({ ...valid, MCP_ENABLED }).MCP_ENABLED).toBe(
        MCP_ENABLED,
      );
    },
  );

  it('rejects anything else for MCP_ENABLED', () => {
    expect(() => validateEnv({ ...valid, MCP_ENABLED: 'yes' })).toThrow(
      /MCP_ENABLED/,
    );
  });

  it('does not reveal values in errors', () => {
    let message = '';
    try {
      validateEnv({ ...valid, DATABASE_URL: 'mysql://user:secret@host/app' });
    } catch (error) {
      message = String(error);
    }
    expect(message).toContain('DATABASE_URL');
    expect(message).not.toContain('secret');
  });
});
