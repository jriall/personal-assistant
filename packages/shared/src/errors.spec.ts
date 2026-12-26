import { describe, expect, it } from 'vitest';
import {
  ConnectionError,
  errorMessage,
  isRefusal,
  toRequestError,
} from './errors';

const UNKNOWN = 'Something went wrong. Please try again.';

describe('toRequestError', () => {
  it('prefers the messages about each field', () => {
    const fields = [
      { field: 'title', messages: ['Too long'] },
      { field: 'dueDate', messages: ['Not a date'] },
    ];
    const error = toRequestError(400, { message: 'Validation failed', fields });
    expect(error.message).toBe('Too long. Not a date');
  });

  it("uses the API's message when there are no fields", () => {
    const error = toRequestError(404, { message: 'Task not found' });
    expect(error.message).toBe('Task not found');
  });

  it.each([
    [500, { message: 'Internal server error' }],
    [400, undefined],
  ])('hides a reply of %i with nothing useful to show', (status, body) => {
    expect(toRequestError(status, body).message).toBe(UNKNOWN);
  });
});

it('shows only messages that are written for the user', () => {
  expect(errorMessage(new TypeError('x is undefined'))).toBe(UNKNOWN);
  expect(errorMessage(new ConnectionError())).toMatch(/Can't reach the server/);
});

it('knows which failures are worth trying again', () => {
  expect(isRefusal(toRequestError(404, undefined))).toBe(true);
  expect(isRefusal(toRequestError(503, undefined))).toBe(false);
  expect(isRefusal(new ConnectionError())).toBe(false);
});
