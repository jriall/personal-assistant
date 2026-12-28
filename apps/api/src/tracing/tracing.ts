import type { NodeSDK } from '@opentelemetry/sdk-node';
import type { SpanExporter } from '@opentelemetry/sdk-trace';

let sdk: NodeSDK | undefined;

/**
 * Records what each request does, and sends it to the address in
 * OTEL_EXPORTER_OTLP_ENDPOINT. Works by changing libraries as they load, so it
 * must finish before NestJS, Express or the database library is imported.
 */
export async function startTracing(exporter?: SpanExporter) {
  // Loaded only when needed, because it slows starting and uses memory.
  const { createSdk } = await import('./sdk.js');
  sdk = createSdk(exporter);
  sdk.start();
}

/** Sends what is still waiting. Never fails, because tracing is optional. */
export async function stopTracing() {
  await sdk?.shutdown().catch(() => undefined);
}
