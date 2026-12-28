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
import { PrivateSpanExporter } from './private-span-exporter';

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
  trace.setGlobalTracerProvider(
    new TracerProvider({
      resource: resourceFromAttributes({
        'service.name': 'web',
        // Cloud Run's name for the running version.
        'service.version': process.env.K_REVISION,
      }),
      sampler: requestSampler,
      spanProcessors: [
        new BatchSpanProcessor({
          exporter: new PrivateSpanExporter(new OTLPTraceExporter()),
          // Next.js does not wait for these when it stops, so send them soon.
          scheduledDelayMillis: 1000,
        }),
      ],
    }),
  );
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
