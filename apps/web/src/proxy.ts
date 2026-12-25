import { NextResponse, type NextRequest } from 'next/server';

export const config = { matcher: '/api/:path*' };

/**
 * Forwards /api to the API, so that the browser only talks to one origin and
 * the session cookie works without cross-origin setup.
 */
export function proxy(request: NextRequest) {
  // Read on each request, so one build works in every environment.
  const url = new URL(process.env.API_URL ?? 'http://localhost:3001');
  // Set the path separately: parsing "//host" as a URL would change the host.
  url.pathname = request.nextUrl.pathname.slice('/api'.length);
  url.search = request.nextUrl.search;
  return NextResponse.rewrite(url);
}
