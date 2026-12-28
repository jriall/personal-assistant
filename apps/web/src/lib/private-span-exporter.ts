import type { Attributes } from '@opentelemetry/api';
import type { ReadableSpan, SpanExporter } from '@opentelemetry/sdk-trace';

/**
 * What a span may say. Next.js also records addresses, which hold searches and
 * Google's sign-in codes, and may record more after an update, so anything not
 * listed is left out. The API has its own list, for what its libraries record.
 */
const SAFE_ATTRIBUTES = new Set([
  'http.method',
  'http.status_code',
  'http.route', // such as /notes/[id], never the ID
  'next.route',
  'next.rsc',
  'next.span_type',
  'net.peer.name',
  'error.type',
  // The kind of error. Its message can repeat what the user wrote.
  'exception.type',
]);

/** Passes on only what is known to hold nothing personal. */
export class PrivateSpanExporter implements SpanExporter {
  constructor(private readonly exporter: SpanExporter) {}

  export(...[spans, done]: Parameters<SpanExporter['export']>) {
    this.exporter.export(spans.map(toPrivateSpan), done);
  }

  shutdown() {
    return this.exporter.shutdown();
  }

  async forceFlush() {
    await this.exporter.forceFlush?.();
  }
}

function toPrivateSpan(span: ReadableSpan): ReadableSpan {
  return {
    name: toPrivateName(span.attributes),
    kind: span.kind,
    spanContext: () => span.spanContext(),
    parentSpanContext: span.parentSpanContext,
    startTime: span.startTime,
    endTime: span.endTime,
    duration: span.duration,
    ended: span.ended,
    status: { code: span.status.code }, // without the error's message
    attributes: keepSafe(span.attributes),
    events: span.events.map(({ name, time, attributes }) => ({
      name,
      time,
      attributes: attributes && keepSafe(attributes),
    })),
    links: span.links.map(({ context }) => ({ context })),
    resource: span.resource,
    instrumentationScope: span.instrumentationScope,
    droppedAttributesCount: span.droppedAttributesCount,
    droppedEventsCount: span.droppedEventsCount,
    droppedLinksCount: span.droppedLinksCount,
  };
}

/** Made from safe parts, because Next.js puts whole addresses in some names. */
function toPrivateName(attributes: Attributes) {
  const type = String(attributes['next.span_type'] ?? 'unknown');
  if (type !== 'BaseServer.handleRequest') return type;
  const isForwarded = String(attributes['http.target']).startsWith('/api/');
  const route = attributes['next.route'] ?? (isForwarded ? '/api' : undefined);
  return [attributes['http.method'], route].filter(Boolean).join(' ');
}

function keepSafe(attributes: Attributes): Attributes {
  const safe = Object.entries(attributes).filter(
    ([key]) =>
      SAFE_ATTRIBUTES.has(key) &&
      // The outer of a request's two spans can say 200 when the answer was not.
      !(key === 'http.status_code' && attributes['next.bubble']),
  );
  return Object.fromEntries(safe);
}
