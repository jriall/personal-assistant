import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module.js';
import { describeError } from '../errors/describe-error.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { runAsSystem } from '../request-context/request-context.js';

// Creates the notifications that are due, as Cloud Scheduler does every hour on
// the live app. For local development, where nothing calls the endpoint.
const app = await NestFactory.createApplicationContext(AppModule, {
  logger: ['error', 'warn'],
});
try {
  const notifications = app.get(NotificationsService);
  await runAsSystem(() => notifications.check());
  console.log('Checked for notifications');
} catch (error) {
  console.error(describeError(error));
  process.exitCode = 1;
} finally {
  await app.close();
}
