import { context, propagation, trace } from '@opentelemetry/api';
import { AsyncLocalStorageContextManager } from '@opentelemetry/context-async-hooks';
import { W3CTraceContextPropagator } from '@opentelemetry/core';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-proto';
import { registerInstrumentations } from '@opentelemetry/instrumentation';
import { ExpressInstrumentation } from '@opentelemetry/instrumentation-express';
import { HttpInstrumentation } from '@opentelemetry/instrumentation-http';
import { NestInstrumentation } from '@opentelemetry/instrumentation-nestjs-core';
import { PgInstrumentation } from '@opentelemetry/instrumentation-pg';
import { UndiciInstrumentation } from '@opentelemetry/instrumentation-undici';
import { resourceFromAttributes } from '@opentelemetry/resources';
import {
  AlwaysOnSampler,
  BatchSpanProcessor,
  TracerProvider,
  type SpanExporter,
} from '@opentelemetry/sdk-trace';
import { PrismaInstrumentation } from '@prisma/instrumentation';
import { register } from 'import-in-the-middle/register-hooks.mjs';
import { googleTraces } from './google-traces.js';
import { PrivateSpanExporter } from './private-span-exporter.js';

// Without this, only libraries loaded with require() are traced. Inspecting a
// module is slow, so list only what the instrumentations below change.
register({
  include: [
    'http',
    'https',
    /\/node_modules\/@nestjs\/core\/(nest-factory|router\/router-execution-context)\.js$/,
    /\/node_modules\/(express|pg|pg-pool)\//,
  ],
});

/**
 * Longer than Cloud Run keeps an unused API, which gets almost no processor
 * time, so that sending can finish whenever there is some. Stopping has its own
 * limit.
 */
const SEND_TIMEOUT = 20 * 60_000;

/**
 * Sets up only the parts that are used. `@opentelemetry/sdk-node` would do this
 * too, but loads hundreds of files for the rest, which slows starting.
 */
export function createSdk(exporter?: SpanExporter, delay = 1000) {
  const { headers, attributes } = googleTraces();
  // Reads its address from the environment.
  exporter ??= new OTLPTraceExporter({ headers, timeoutMillis: SEND_TIMEOUT });
  const provider = new TracerProvider({
    resource: resourceFromAttributes({
      'service.name': 'api',
      // Cloud Run's name for the running version.
      'service.version': process.env.K_REVISION,
      ...attributes,
    }),
    // Cloud Run marks most requests as not sampled, and the default obeys it.
    sampler: new AlwaysOnSampler(),
    spanProcessors: [
      new BatchSpanProcessor({
        exporter: new PrivateSpanExporter(exporter),
        scheduledDelayMillis: delay,
      }),
    ],
  });
  context.setGlobalContextManager(
    new AsyncLocalStorageContextManager().enable(),
  );
  // The default also passes on "baggage", which can hold anything.
  propagation.setGlobalPropagator(new W3CTraceContextPropagator());
  trace.setGlobalTracerProvider(provider);
  registerInstrumentations({
    instrumentations: [
      new HttpInstrumentation({
        // Cloud Run and releases check these. Nothing under them is traced.
        ignoreIncomingRequestHook: ({ url }) =>
          url?.startsWith('/health/') ?? false,
      }),
      new ExpressInstrumentation(),
      new NestInstrumentation(),
      new PrismaInstrumentation(),
      new PgInstrumentation(),
      new UndiciInstrumentation(), // fetch, used to reach Google
    ],
  });
  return provider;
}
