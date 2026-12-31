import { createHash, randomBytes } from 'node:crypto';

export const PUBLIC_API = 'http://localhost:3000/api';
export const MCP = `${PUBLIC_API}/mcp`;

/** Copies of what Claude publishes about itself. */
export const CLAUDE = {
  client_id: 'https://claude.ai/oauth/mcp-oauth-client-metadata',
  client_name: 'Claude',
  client_uri: 'https://claude.ai',
  redirect_uris: ['https://claude.ai/api/mcp/auth_callback'],
  grant_types: [
    'authorization_code',
    'refresh_token',
    'urn:ietf:params:oauth:grant-type:jwt-bearer',
  ],
  response_types: ['code'],
  token_endpoint_auth_method: 'none',
};
export const CLAUDE_CODE = {
  client_id: 'https://claude.ai/oauth/claude-code-client-metadata',
  client_name: 'Claude Code',
  client_uri: 'https://claude.ai',
  redirect_uris: ['http://localhost/callback', 'http://127.0.0.1/callback'],
  grant_types: ['authorization_code', 'refresh_token'],
  response_types: ['code'],
  application_type: 'native',
  token_endpoint_auth_method: 'none',
};

/** Describes itself just as well, but is not one that may connect. */
export const OTHER_APP = {
  ...CLAUDE,
  client_id: 'https://example.com/app.json',
  client_uri: 'https://example.com',
  redirect_uris: ['https://example.com/callback'],
};

/** Stands in for claude.ai and other sites. */
export const fetchApp: typeof fetch = (input) => {
  const document = [CLAUDE, CLAUDE_CODE, OTHER_APP].find(
    ({ client_id }) => client_id === String(input),
  );
  return Promise.resolve(
    document ? Response.json(document) : new Response(null, { status: 404 }),
  );
};

export type Tokens = { access_token: string; refresh_token: string };

/** A browser, with its own cookies, in which someone is signed in. */
export class Browser {
  private readonly cookies = new Map<string, string>();

  /** Without a token, nobody is signed in. */
  constructor(
    public address: string,
    private readonly token?: string,
  ) {}

  async open(url: string, method: 'GET' | 'POST' = 'GET') {
    // The web app forwards /api to the API.
    const path = url.replace(PUBLIC_API, '');
    const cookies = [...this.cookies].map((pair) => pair.join('='));
    const response = await fetch(`${this.address}${path}`, {
      method,
      redirect: 'manual',
      headers: {
        cookie: cookies.join('; '),
        ...(this.token && { authorization: `Bearer ${this.token}` }),
      },
    });
    for (const cookie of response.headers.getSetCookie()) {
      const [, name = '', value = ''] = /^([^=]+)=([^;]*)/.exec(cookie) ?? [];
      this.cookies.set(name, value);
    }
    return response;
  }
}

/** Claude asking to connect. */
export class Attempt {
  readonly verifier = randomBytes(32).toString('base64url');
  readonly redirectUri: string;
  private readonly clientId: string;
  private readonly browser: Browser;

  constructor(
    private address: string,
    options: {
      token?: string;
      app?: { client_id: string };
      redirectUri?: string;
    },
  ) {
    this.browser = new Browser(address, options.token);
    this.clientId = (options.app ?? CLAUDE).client_id;
    this.redirectUri = options.redirectUri ?? CLAUDE.redirect_uris[0] ?? '';
  }

  /** Continues with another instance of the API. */
  moveTo(address: string) {
    this.address = address;
    this.browser.address = address;
  }

  /** Opens the address that Claude sends the browser to. */
  start(changes: Record<string, string | undefined> = {}) {
    const params = {
      client_id: this.clientId,
      redirect_uri: this.redirectUri,
      response_type: 'code',
      scope:
        'tasks:read tasks:create tasks:update tasks:add_to_descriptions projects:read areas:read notes:read notes:create books:read books:create books:update_status birthdays:read birthdays:create birthdays:update offline_access',
      state: 'claude-state',
      resource: MCP,
      code_challenge: createHash('sha256')
        .update(this.verifier)
        .digest('base64url'),
      code_challenge_method: 'S256',
      ...changes,
    };
    const query = new URLSearchParams(
      Object.entries(params).flatMap(([name, value]) =>
        value === undefined ? [] : [[name, value]],
      ),
    );
    return this.browser.open(`/oauth/auth?${query}`);
  }

  /** Starts, and returns the ID of the attempt from the approval page. */
  async reachApproval(changes?: Record<string, string | undefined>) {
    const location = (await this.start(changes)).headers.get('location') ?? '';
    const id = /^\/connect\/([\w-]+)$/.exec(location)?.[1];
    if (!id) throw new Error(`Did not reach the approval page: ${location}`);
    return id;
  }

  /** What the approval page does. */
  request(id: string, action?: 'approve' | 'cancel') {
    return action
      ? this.browser.open(`/connections/${id}/${action}`, 'POST')
      : this.browser.open(`/connections/${id}`);
  }

  /** Answers, and returns what Claude is told. */
  async answer(id: string, action: 'approve' | 'cancel') {
    const { url } = (await (await this.request(id, action)).json()) as {
      url: string;
    };
    const response = await this.browser.open(url);
    const callback = response.headers.get('location') ?? '';
    if (!callback.startsWith(`${this.redirectUri}?`)) {
      throw new Error(`Did not return to Claude: ${callback}`);
    }
    return new URL(callback).searchParams;
  }

  /** Swaps a code for tokens. */
  redeem(code: string, verifier = this.verifier) {
    return this.requestTokens({
      grant_type: 'authorization_code',
      code,
      code_verifier: verifier,
      redirect_uri: this.redirectUri,
    });
  }

  refresh(refreshToken: string) {
    return this.requestTokens({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    });
  }

  private requestTokens(body: Record<string, string>) {
    return fetch(`${this.address}/oauth/token`, {
      method: 'POST',
      body: new URLSearchParams({
        client_id: this.clientId,
        resource: MCP,
        ...body,
      }),
    });
  }

  /** Does everything, and returns the tokens. */
  async connect(changes?: Record<string, string | undefined>) {
    const id = await this.reachApproval(changes);
    const answer = await this.answer(id, 'approve');
    const response = await this.redeem(answer.get('code') ?? '');
    if (!response.ok) throw new Error(`No tokens: ${await response.text()}`);
    return (await response.json()) as Tokens;
  }
}
