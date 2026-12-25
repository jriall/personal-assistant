import { describe, expect, it } from 'vitest';
import { validateEnv } from './env.js';

const DATABASE_URL = 'postgresql://user:secret@localhost:5432/app';

describe('validateEnv', () => {
  it('applies the default port', () => {
    expect(validateEnv({ DATABASE_URL })).toMatchObject({
      DATABASE_URL,
      PORT: 3001,
    });
  });

  it('converts the port to a number', () => {
    expect(validateEnv({ DATABASE_URL, PORT: '8080' }).PORT).toBe(8080);
  });

  it('names a missing variable', () => {
    expect(() => validateEnv({})).toThrow(/DATABASE_URL must be set/);
  });

  it.each(['abc', '0', '70000'])('rejects port %s', (PORT) => {
    expect(() => validateEnv({ DATABASE_URL, PORT })).toThrow(/PORT/);
  });

  it('does not reveal values in errors', () => {
    let message = '';
    try {
      validateEnv({ DATABASE_URL: 'mysql://user:secret@host/app' });
    } catch (error) {
      message = String(error);
    }
    expect(message).toContain('DATABASE_URL');
    expect(message).not.toContain('secret');
  });
});
