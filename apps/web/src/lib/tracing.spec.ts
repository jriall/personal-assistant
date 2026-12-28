import { ROOT_CONTEXT, SpanKind, trace } from '@opentelemetry/api';
import {
  SimpleSpanProcessor,
  TracerProvider,
  type ReadableSpan,
} from '@opentelemetry/sdk-trace';
import { beforeEach, describe, expect, it } from 'vitest';
import { PrivateSpanExporter } from './private-span-exporter';
import { requestSampler } from './tracing';

const SECRET = 'Private title';

const sent: ReadableSpan[] = [];
const tracer = new TracerProvider({
  sampler: requestSampler,
  spanProcessors: [
    new SimpleSpanProcessor({
      exporter: new PrivateSpanExporter({
        export: (spans, done) => {
          sent.push(...spans);
          done({ code: 0 });
        },
        shutdown: () => Promise.resolve(),
      }),
    }),
  ],
}).getTracer('next.js');

/** Starts a request's span with what Next.js says about it. */
const startRequest = (target: string, parent = ROOT_CONTEXT) =>
  tracer.startSpan(
    'GET',
    {
      kind: SpanKind.SERVER,
      attributes: {
        'next.span_type': 'BaseServer.handleRequest',
        'http.method': 'GET',
        'http.target': target,
      },
    },
    parent,
  );

beforeEach(() => {
  sent.length = 0;
});

describe('requestSampler', () => {
  it('records requests, even if the caller marked them as not sampled', () => {
    const parent = trace.setSpanContext(ROOT_CONTEXT, {
      traceId: 'a'.repeat(32),
      spanId: 'b'.repeat(16),
      traceFlags: 0,
      isRemote: true,
    });
    startRequest('/api/tasks', parent).end();
    expect(sent).toHaveLength(1);
    expect(sent[0]?.spanContext().traceId).toBe('a'.repeat(32));
  });

  it('leaves out health checks and what is within them', () => {
    const request = startRequest('/api/health/ready');
    tracer
      .startSpan('middleware GET', {}, trace.setSpan(ROOT_CONTEXT, request))
      .end();
    request.end();
    expect(sent).toEqual([]);
  });

  it("leaves out Next.js's own start", () => {
    tracer.startSpan('load route module').end();
    expect(sent).toEqual([]);
  });
});

describe('PrivateSpanExporter', () => {
  const sentText = () =>
    JSON.stringify(
      sent.map(({ name, attributes, events, status }) => ({
        name,
        attributes,
        events,
        status,
      })),
    );

  it('names a page by its route, without its address', () => {
    const span = startRequest(`/notes/${SECRET}?view=${SECRET}`);
    span.setAttributes({
      'next.route': '/notes/[id]',
      'http.status_code': 404,
    });
    span.end();
    expect(sent[0]?.name).toBe('GET /notes/[id]');
    expect(sent[0]?.attributes).toMatchObject({ 'http.status_code': 404 });
    expect(sentText()).not.toContain(SECRET);
  });

  it('names a forwarded request, without its address', () => {
    startRequest(`/api/auth/google/callback?code=${SECRET}`).end();
    expect(sent[0]?.name).toBe('GET /api');
    expect(sentText()).not.toContain(SECRET);
  });

  it('leaves out a status that may be wrong', () => {
    const span = startRequest('/api/tasks');
    span.setAttributes({ 'http.status_code': 200, 'next.bubble': true });
    span.end();
    expect(sent[0]?.attributes).not.toHaveProperty('http.status_code');
  });

  it("leaves out addresses in names, and errors' messages", () => {
    const request = startRequest('/error-reports');
    const url = `https://example.com/?key=${SECRET}`;
    const span = tracer.startSpan(
      `fetch POST ${url}`,
      {
        attributes: {
          'next.span_type': 'AppRender.fetch',
          'next.span_name': `fetch POST ${url}`,
          'http.url': url,
        },
      },
      trace.setSpan(ROOT_CONTEXT, request),
    );
    span.recordException(new TypeError(SECRET));
    span.setStatus({ code: 2, message: SECRET });
    span.end();
    expect(sent[0]?.name).toBe('AppRender.fetch');
    expect(sent[0]?.status).toEqual({ code: 2 });
    expect(sentText()).toContain('TypeError');
    expect(sentText()).not.toContain(SECRET);
  });
});
