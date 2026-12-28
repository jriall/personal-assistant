import { setTimeout } from 'node:timers/promises';
import type { SpanExporter, TracerProvider } from '@opentelemetry/sdk-trace';

/** Cloud Run allows 10 seconds for stopping, which includes the requests. */
const STOP_TIMEOUT = 3000;

let provider: TracerProvider | undefined;

/**
 * Records what each request does, and sends it to the address in
 * OTEL_EXPORTER_OTLP_ENDPOINT. Works by changing libraries as they load, so it
 * must finish before NestJS, Express or the database library is imported.
 */
export async function startTracing(exporter?: SpanExporter, delay?: number) {
  // Loaded only when needed, because it slows starting and uses memory.
  const { createSdk } = await import('./sdk.js');
  provider = createSdk(exporter, delay);
}

/** Sends what is still waiting. Never fails, because tracing is optional. */
export async function stopTracing() {
  await Promise.race([
    provider?.shutdown().catch(() => undefined),
    setTimeout(STOP_TIMEOUT, undefined, { ref: false }),
  ]);
}
