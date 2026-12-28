// Loaded before the API, so that it does not need the network to learn about
// Claude. A copy of what Claude Code publishes about itself.
const CLAUDE_CODE = {
  client_id: 'https://claude.ai/oauth/claude-code-client-metadata',
  client_name: 'Claude Code',
  redirect_uris: ['http://localhost/callback', 'http://127.0.0.1/callback'],
  grant_types: ['authorization_code', 'refresh_token'],
  response_types: ['code'],
  application_type: 'native',
  token_endpoint_auth_method: 'none',
};

const realFetch = globalThis.fetch;
globalThis.fetch = (input, init) =>
  // The API may ask with a string or a URL.
  !(input instanceof Request) && String(input) === CLAUDE_CODE.client_id
    ? Promise.resolve(Response.json(CLAUDE_CODE))
    : realFetch(input, init);
