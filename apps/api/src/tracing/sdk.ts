import { W3CTraceContextPropagator } from '@opentelemetry/core';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-proto';
import { ExpressInstrumentation } from '@opentelemetry/instrumentation-express';
import { HttpInstrumentation } from '@opentelemetry/instrumentation-http';
import { NestInstrumentation } from '@opentelemetry/instrumentation-nestjs-core';
import { PgInstrumentation } from '@opentelemetry/instrumentation-pg';
import { UndiciInstrumentation } from '@opentelemetry/instrumentation-undici';
import { resourceFromAttributes } from '@opentelemetry/resources';
import { NodeSDK } from '@opentelemetry/sdk-node';
import { AlwaysOnSampler, type SpanExporter } from '@opentelemetry/sdk-trace';
import { PrismaInstrumentation } from '@prisma/instrumentation';
import { register } from 'import-in-the-middle/register-hooks.mjs';
import { googleTraces } from './google-traces.js';
import { PrivateSpanExporter } from './private-span-exporter.js';

// Without this, only libraries loaded with require() are traced. This way of
// doing it, and listing only what the instrumentations below change, keep
// tracing from more than doubling the time the API takes to start.
register({
  include: [
    'http',
    'https',
    /\/node_modules\/(@nestjs\/core|express|pg|pg-pool)\//,
  ],
});

export function createSdk(exporter?: SpanExporter) {
  const { headers, attributes } = googleTraces();
  // Reads its address from the environment. The time limit keeps a missing
  // server from delaying shutdown.
  exporter ??= new OTLPTraceExporter({ headers, timeoutMillis: 3000 });
  return new NodeSDK({
    resource: resourceFromAttributes({
      'service.name': 'api',
      // Cloud Run's name for the running version.
      'service.version': process.env.K_REVISION,
      ...attributes,
    }),
    // Would add the computer's name and the command's full path.
    autoDetectResources: false,
    traceExporter: new PrivateSpanExporter(exporter),
    // Cloud Run marks most requests as not sampled, and the default obeys it.
    sampler: new AlwaysOnSampler(),
    // The default also passes on "baggage", which can hold anything.
    textMapPropagator: new W3CTraceContextPropagator(),
    // Only traces are sent, whatever the environment says.
    metricReaders: [],
    logRecordProcessors: [],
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
}
