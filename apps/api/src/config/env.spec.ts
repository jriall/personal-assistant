import { describe, expect, it } from 'vitest';
import { validateEnv } from './env.js';

const valid = {
  DATABASE_URL: 'postgresql://user:secret@localhost:5432/app',
  PUBLIC_API_URL: 'http://localhost:3001',
  GOOGLE_CLIENT_ID: 'id',
  GOOGLE_CLIENT_SECRET: 'secret',
  OWNER_EMAIL: 'owner@example.com',
};

describe('validateEnv', () => {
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
