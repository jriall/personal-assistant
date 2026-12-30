import type { NestExpressApplication } from '@nestjs/platform-express';
import { limitDuration } from './request-context/limit-duration.js';

/** Must be called before the app starts. */
export function setRequestLimits(app: NestExpressApplication) {
  // First, so that it covers the time that a body takes to arrive.
  app.use(limitDuration);
  // Enough for the longest note. Its 100,000 characters can take 4 bytes each,
  // and the default limit is 100 kB in total.
  app.useBodyParser('json', { limit: '500kb' });
}
