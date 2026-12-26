/** An error whose message is written for the user. */
export class UserError extends Error {}

export const messageFor = (error: unknown) =>
  error instanceof UserError
    ? error.message
    : 'Something went wrong. Please try again.';
