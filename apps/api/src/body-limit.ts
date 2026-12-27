import type { NestExpressApplication } from '@nestjs/platform-express';

/**
 * Allows requests large enough for the longest note. Its 100,000 characters can
 * take 4 bytes each, and the default limit is 100 kB in total.
 */
export const setBodyLimit = (app: NestExpressApplication) =>
  app.useBodyParser('json', { limit: '500kb' });
