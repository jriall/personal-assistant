// Far larger than a report without breadcrumbs or attachments.
const MAX_BYTES = 200_000;

/**
 * Passes the browser's error reports on to Sentry. Nothing else about the
 * request is passed on, such as cookies or the user's IP address.
 *
 * Public, because errors can happen before signing in. It can only send to our
 * own Sentry project, whose address every browser is given anyway.
 */
export async function POST(request: Request) {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
  if (!dsn) return new Response(null, { status: 404 });
  if (request.headers.get('Sec-Fetch-Site') !== 'same-origin') {
    return new Response(null, { status: 403 });
  }
  const size = Number(request.headers.get('Content-Length'));
  // Also refuses a request that does not say how large it is.
  if (!(size > 0 && size <= MAX_BYTES)) {
    return new Response(null, { status: 413 });
  }
  try {
    const { status } = await fetch(toEnvelopeUrl(dsn), {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-sentry-envelope' },
      body: await request.text(),
      signal: AbortSignal.timeout(5000),
    });
    // The browser waits before sending more if this is 429.
    return new Response(null, { status });
  } catch {
    return new Response(null, { status: 502 });
  }
}

/** A DSN looks like https://<key>@<host>/<project>. */
function toEnvelopeUrl(dsn: string) {
  const { protocol, host, username, pathname } = new URL(dsn);
  return `${protocol}//${host}/api${pathname}/envelope/?sentry_key=${username}&sentry_version=7`;
}
