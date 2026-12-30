import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { setRequestLimits } from './request-limits.js';
import type { Env } from './config/env.js';
import { CloudLogger } from './logging/cloud-logger.js';

// Checked in main.ts. Read here because the logger is needed before the config.
const project = process.env.GOOGLE_CLOUD_PROJECT;

const app = await NestFactory.create<NestExpressApplication>(AppModule, {
  // Otherwise NestJS stops the process before the failure can be reported.
  abortOnError: false,
  logger: project ? new CloudLogger(project) : undefined,
});
setRequestLimits(app);
app.enableShutdownHooks();
const config = app.get<ConfigService<Env, true>>(ConfigService);
await app.listen(config.get('PORT', { infer: true }));
