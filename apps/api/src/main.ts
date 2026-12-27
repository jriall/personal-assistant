import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { setBodyLimit } from './body-limit.js';
import type { Env } from './config/env.js';
import { startErrorReports } from './errors/error-reports.js';

const app = await NestFactory.create<NestExpressApplication>(AppModule);
setBodyLimit(app);
app.enableShutdownHooks();
const config = app.get<ConfigService<Env, true>>(ConfigService);
startErrorReports(
  config.get('SENTRY_DSN', { infer: true }),
  process.env.K_REVISION, // Cloud Run's name for the running version
);
await app.listen(config.get('PORT', { infer: true }));
