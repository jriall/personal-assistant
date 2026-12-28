import type { ApiError } from '@personal-assistant/api-client';

/** An error whose message is written for the user. */
export class UserError extends Error {}

/** The API could not be reached, so there is no reply. */
export class ConnectionError extends UserError {
  constructor() {
    super(
      "Can't reach the server. Please check your connection and try again.",
    );
  }
}

/** The API replied, but did not do what was asked. */
export class RequestError extends UserError {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

const UNKNOWN = 'Something went wrong. Please try again.';

export const errorMessage = (error: unknown) =>
  error instanceof UserError ? error.message : UNKNOWN;

/** A mistake in the app itself, rather than a problem to tell the user about. */
export const isUnexpected = (error: unknown) => !(error instanceof UserError);

/** Describes a failed reply from the API, given its status and body. */
export function toRequestError(status: number, body: unknown) {
  const { message, fields } = (body ?? {}) as Partial<ApiError>;
  const details = fields?.flatMap((field) => field.messages).join('. ');
  // Server errors have nothing useful to show.
  const text = status < 500 ? details || message : undefined;
  return new RequestError(text || UNKNOWN, status);
}

/** The API understood and refused, so asking again would not help. */
export const isRefusal = (error: unknown) =>
  error instanceof RequestError && error.status < 500;
