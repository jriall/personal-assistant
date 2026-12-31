// Runs on Cloudflare, and forwards the app's own address to the web app on Cloud
// Run. It holds no rules about the app, and must never log or save a request.
export default {
  /**
   * @param {Request} request
   * @param {{ CLOUD_RUN_URL: string }} env
   */
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.protocol === 'http:') {
      url.protocol = 'https:';
      return Response.redirect(url.href, 308);
    }

    // Set separately: parsing "//host" as a URL would change the host.
    const target = new URL(env.CLOUD_RUN_URL);
    target.pathname = url.pathname;
    target.search = url.search;

    const received = await fetch(new Request(target, request), {
      // The browser follows redirects, such as the one to Google's sign-in.
      redirect: 'manual',
      // Nothing of the user's may stay in Cloudflare's cache.
      cache: 'no-store',
    });

    // Copied, because the headers of what was received cannot be changed.
    const response = new Response(received.body, received);
    response.headers.set('Strict-Transport-Security', 'max-age=31536000');
    // Cloudflare otherwise adds its analytics to pages and rewrites any email
    // addresses in them.
    if (response.headers.get('Content-Type')?.startsWith('text/html')) {
      response.headers.append('Cache-Control', 'no-transform');
    }
    return response;
  },
};
