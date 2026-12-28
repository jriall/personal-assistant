const GOOGLE = 'https://telemetry.googleapis.com';

/** Gives this container a token for its own service account. */
const TOKEN_URL =
  'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token';

/**
 * What Google Cloud needs in order to accept traces. Empty for anywhere else,
 * so that Google's token is never sent there.
 */
export const googleTraces = () =>
  process.env.OTEL_EXPORTER_OTLP_ENDPOINT === GOOGLE
    ? {
        headers: authorize,
        attributes: { 'gcp.project_id': process.env.GOOGLE_CLOUD_PROJECT },
      }
    : {};

/**
 * Asks each time, because tokens expire and Cloud Run keeps the current one.
 * Must not fail. Without a token, Google refuses the traces and they are lost.
 */
async function authorize(): Promise<Record<string, string>> {
  try {
    const response = await fetch(TOKEN_URL, {
      headers: { 'Metadata-Flavor': 'Google' },
      cache: 'no-store',
      signal: AbortSignal.timeout(2000),
    });
    const body = (await response.json()) as { access_token?: unknown };
    return typeof body.access_token === 'string'
      ? { Authorization: `Bearer ${body.access_token}` }
      : {};
  } catch {
    return {};
  }
}
