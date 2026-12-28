import { HttpException, Logger } from '@nestjs/common';
import { describeError } from '../errors/describe-error.js';
import { reportError } from '../errors/error-reports.js';
import { ValidationException } from '../errors/validation.js';

const logger = new Logger('McpTools');

const failure = (text: string) => ({
  content: [{ type: 'text' as const, text }],
  isError: true as const,
});

/**
 * Runs a tool and turns its result, or its failure, into an answer for Claude.
 * The library would send any error's message to Claude without logging it, and
 * messages can hold internal details. This does what `ApiExceptionFilter` does
 * for the rest of the API, which errors inside a tool never reach.
 */
export async function answer<Result>(run: () => Promise<Result>) {
  try {
    // The library also adds the result as text, for clients that need it.
    return { structuredContent: await run() };
  } catch (error) {
    await reportError(error);
    // Says what is wrong with each field, so that Claude can correct it.
    if (error instanceof ValidationException) {
      const problems = error.fields.map(
        ({ field, messages }) => `${field}: ${messages.join(', ')}`,
      );
      return failure([error.message, ...problems].join('\n'));
    }
    if (error instanceof HttpException && error.getStatus() < 500) {
      return failure(error.message);
    }
    logger.error(describeError(error));
    return failure('Something went wrong in the app');
  }
}
