import { existsSync } from 'node:fs';
import { startErrorReports } from './errors/error-reports.js';

// NestJS reads this file too, but only after error reports must have started.
if (existsSync('.env')) process.loadEnvFile();

// Cloud Run names the running version in K_REVISION.
startErrorReports(process.env.SENTRY_DSN, process.env.K_REVISION);

// Not imported at the top, because everything there loads first, and what goes
// wrong while loading could not be reported.
await import('./serve.js');
