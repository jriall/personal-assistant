import type { Attributes } from '@opentelemetry/api';
import type { ReadableSpan, SpanExporter } from '@opentelemetry/sdk-trace';

/**
 * What a span may say. Libraries also record addresses with their queries,
 * which hold Google's sign-in codes, and may record more after an update, so
 * anything not listed is left out.
 */
const SAFE_ATTRIBUTES = new Set([
  'http.request.method',
  'http.response.status_code',
  'http.route', // such as /tasks/:id, never the ID
  'server.address',
  'server.port',
  'error.type',
  'express.name',
  'express.type',
  'nestjs.callback',
  'nestjs.controller',
  'nestjs.type',
  'db.system.name',
  // Has placeholders such as $1 instead of values.
  'db.query.text',
  // Prisma's own names for the operation and the table.
  'method',
  'model',
  'name',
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
    name: span.name,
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

const keepSafe = (attributes: Attributes): Attributes =>
  Object.fromEntries(
    Object.entries(attributes).filter(([key]) => SAFE_ATTRIBUTES.has(key)),
  );
