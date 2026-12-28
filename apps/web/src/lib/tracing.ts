import {
  context,
  propagation,
  SpanKind,
  trace,
  type Attributes,
} from '@opentelemetry/api';
import { AsyncLocalStorageContextManager } from '@opentelemetry/context-async-hooks';
import { W3CTraceContextPropagator } from '@opentelemetry/core';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-proto';
import { resourceFromAttributes } from '@opentelemetry/resources';
import {
  BatchSpanProcessor,
  ParentBasedSampler,
  SamplingDecision,
  TracerProvider,
  type Sampler,
} from '@opentelemetry/sdk-trace';
import { googleTraces } from './google-traces';
import { PrivateSpanExporter } from './private-span-exporter';

/**
 * Longer than Cloud Run keeps an unused app, which gets almost no processor
 * time, so that sending can finish whenever there is some.
 */
const SEND_TIMEOUT = 20 * 60_000;
/** Cloud Run allows 10 seconds for stopping, which includes the requests. */
const STOP_TIMEOUT = 3000;

/**
 * Records requests to the web app, and sends them to the address in
 * OTEL_EXPORTER_OTLP_ENDPOINT. Next.js does the recording, and tells the API
 * which trace a forwarded request belongs to.
 */
export function startTracing() {
  context.setGlobalContextManager(
    new AsyncLocalStorageContextManager().enable(),
  );
  propagation.setGlobalPropagator(new W3CTraceContextPropagator());
  const { headers, attributes } = googleTraces();
  const provider = new TracerProvider({
    resource: resourceFromAttributes({
      'service.name': 'web',
      // Cloud Run's name for the running version.
      'service.version': process.env.K_REVISION,
      ...attributes,
    }),
    sampler: requestSampler,
    spanProcessors: [
      new BatchSpanProcessor({
        exporter: new PrivateSpanExporter(
          new OTLPTraceExporter({ headers, timeoutMillis: SEND_TIMEOUT }),
        ),
        scheduledDelayMillis: 1000,
      }),
    ],
  });
  trace.setGlobalTracerProvider(provider);
  sendBeforeExit(provider);
}

/**
 * Next.js finishes its requests when told to stop, then exits without waiting
 * for anything else. It has no setting for this, so its exit is delayed until
 * the last traces are sent. On Cloud Run they are often still waiting, because
 * the app gets almost no processor time between requests.
 */
function sendBeforeExit(provider: TracerProvider) {
  process.once('SIGTERM', () => {
    const exit = process.exit.bind(process);
    process.exit = ((code) => {
      const stop = () => exit(code);
      setTimeout(stop, STOP_TIMEOUT);
      provider.shutdown().then(stop, stop);
    }) as typeof process.exit;
  });
}

/** Next.js also traces its own start, as many separate traces. */
const onlyRequests: Sampler = {
  shouldSample: (_context, _traceId, _name, kind, attributes) => ({
    decision:
      kind === SpanKind.SERVER && !isHealthCheck(attributes)
        ? SamplingDecision.RECORD_AND_SAMPLED
        : SamplingDecision.NOT_RECORD,
  }),
  toString: () => 'OnlyRequests',
};

const isHealthCheck = (attributes: Attributes) =>
  String(attributes['http.target']).startsWith('/api/health/');

/** Everything within a request follows what was decided for the request. */
export const requestSampler = new ParentBasedSampler({
  root: onlyRequests,
  remoteParentSampled: onlyRequests,
  // Cloud Run marks most requests as not sampled, and the default obeys it.
  remoteParentNotSampled: onlyRequests,
});
