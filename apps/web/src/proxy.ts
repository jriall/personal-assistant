import { NextResponse, type NextRequest } from 'next/server';

export const config = {
  // Everything except files that never change, which hold no pages.
  matcher: '/((?!_next/static|_next/image).*)',
};

/**
 * How to connect to the MCP server and to OAuth. Clients look for these at the
 * start of the address, with the path at the end. Claude Code does not always
 * use the address that the API gives it.
 */
const WELL_KNOWN = new Map([
  [
    '/.well-known/oauth-protected-resource/api/mcp',
    '/.well-known/oauth-protected-resource/mcp',
  ],
  [
    '/.well-known/oauth-authorization-server/api/oauth',
    '/oauth/.well-known/oauth-authorization-server',
  ],
]);

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const wellKnown = WELL_KNOWN.get(pathname);
  if (wellKnown) return forwardToApi(request, wellKnown);
  return pathname === '/api' || pathname.startsWith('/api/')
    ? forwardToApi(request, pathname.slice('/api'.length))
    : protectPage(request);
}

/**
 * Forwards /api to the API, so that the browser only talks to one origin and
 * the session cookie works without cross-origin setup.
 */
function forwardToApi(request: NextRequest, path: string) {
  // Read on each request, so one build works in every environment.
  const url = new URL(process.env.API_URL ?? 'http://localhost:3001');
  // Set the path separately: parsing "//host" as a URL would change the host.
  url.pathname = path;
  url.search = request.nextUrl.search;
  return NextResponse.rewrite(url);
}

/**
 * Lets a page run only our own scripts and load from only our own origin, apart
 * from the user's images. This is a second defence, in case someone else's HTML
 * ever gets into a page.
 */
function protectPage(request: NextRequest) {
  const nonce = crypto.randomUUID();
  // React needs eval for its error messages, only in development.
  const development =
    process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : '';
  // Read on each request, like API_URL. Ends in a slash, to allow only what is
  // in the bucket.
  const imagesUrl = process.env.IMAGES_URL ?? 'http://localhost:4443/images/';
  const policy = [
    "default-src 'self'",
    // Next.js writes scripts into the page, which need the nonce. The others are
    // files on our own origin.
    `script-src 'self' 'nonce-${nonce}'${development}`,
    // Components set their own styles, which cannot be given a nonce.
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${imagesUrl}`,
    "font-src 'self' data:",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');

  // Next.js reads the nonce from the request and adds it to its own scripts.
  const headers = new Headers(request.headers);
  headers.set('Content-Security-Policy', policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set('Content-Security-Policy', policy);
  return response;
}
