import { Prisma } from '../generated/prisma/client.js';

/**
 * Describes an unexpected error for the log. Prisma's message about a malformed
 * query repeats the query, which can include what the user wrote, so only where
 * it happened is kept.
 */
export function describeError(error: unknown): string {
  if (error instanceof Prisma.PrismaClientValidationError) {
    const lines = error.stack?.split('\n') ?? [];
    const frames = lines.filter((line) => /^\s+at /.test(line));
    return [`${error.name}: message left out`, ...frames].join('\n');
  }
  return error instanceof Error
    ? (error.stack ?? error.message)
    : String(error);
}
