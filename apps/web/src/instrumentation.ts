/** Next.js runs this once, before the first request. */
export async function register() {
  if (
    process.env.NEXT_RUNTIME === 'nodejs' &&
    process.env.OTEL_EXPORTER_OTLP_ENDPOINT
  ) {
    // Loaded only when needed, because it slows starting and uses memory.
    const { startTracing } = await import('./lib/tracing');
    startTracing();
  }
}
