import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module.js';
import { BookCoversService } from '../book-covers/book-covers.service.js';
import { describeError } from '../errors/describe-error.js';
import { runAsSystem } from '../request-context/request-context.js';

// Looks for the covers of a few books, as Cloud Scheduler does every hour on the
// live app. For local development, where nothing calls the endpoint.
const app = await NestFactory.createApplicationContext(AppModule, {
  logger: ['error', 'warn'],
});
try {
  const bookCovers = app.get(BookCoversService);
  const { looked, found } = await runAsSystem(() => bookCovers.run());
  console.log(`Looked for ${looked} covers and found ${found}`);
} catch (error) {
  console.error(describeError(error));
  process.exitCode = 1;
} finally {
  await app.close();
}
