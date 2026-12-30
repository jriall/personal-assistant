const GOOGLE = 'https://telemetry.googleapis.com';

/** Gives this container a token for its own service account. */
export const TOKEN_URL =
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
 * Tries again, because Cloud Run gives almost no processor time between
 * requests, and any time limit can then run out. Must not fail. Without a
 * token, Google refuses the traces and they are lost.
 */
async function authorize(): Promise<Record<string, string>> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const token = await getToken().catch(() => undefined);
    if (token) return { Authorization: `Bearer ${token}` };
  }
  return {};
}

async function getToken() {
  const response = await fetch(TOKEN_URL, {
    headers: { 'Metadata-Flavor': 'Google' },
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  });
  const body = (await response.json()) as { access_token?: unknown };
  return typeof body.access_token === 'string' ? body.access_token : undefined;
}
