import { existsSync } from 'node:fs';
import { validateEnv } from './config/env.js';
import { startErrorReports } from './errors/error-reports.js';
import { startTracing } from './tracing/tracing.js';

// NestJS reads this file too, but only after these must have started.
if (existsSync('.env')) process.loadEnvFile();

// First, so that it can report what goes wrong below. Cloud Run names the
// running version in K_REVISION.
startErrorReports(process.env.SENTRY_DSN, process.env.K_REVISION);

const env = validateEnv(process.env);
if (env.OTEL_EXPORTER_OTLP_ENDPOINT) await startTracing();

// Not imported at the top, because everything there loads first: too early to
// be traced, or for a failure to be reported.
await import('./serve.js');
