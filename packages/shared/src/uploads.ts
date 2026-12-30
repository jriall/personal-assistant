import { RequestError, UserError } from './errors';

/** The file itself is the problem, so trying again would not help. */
export class UploadFileError extends UserError {}

/** Whether an upload would only fail again, whoever refused the file. */
export const isBadFile = (error: unknown) =>
  error instanceof UploadFileError ||
  (error instanceof RequestError && [400, 413].includes(error.status));
