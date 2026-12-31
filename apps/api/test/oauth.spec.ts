import {
  auth,
  Client,
  StreamableHTTPClientTransport,
  type OAuthClientProvider,
  type OAuthTokens,
} from '@modelcontextprotocol/client';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  Attempt,
  CLAUDE,
  CLAUDE_CODE,
  MCP,
  OTHER_APP,
  PUBLIC_API,
  type Tokens,
} from './claude.js';
import { createApp, useSignedInApp } from './signed-in-app.js';

type Session = { id: string; deviceName: string };

describe('oauth', () => {
  const app = useSignedInApp();
  let address: string;
  let attempt: Attempt;

  beforeEach(async () => {
    address = await app.listen();
    attempt = new Attempt(address, { token: app.token });
  });

  /** The status of a request to the MCP server. */
  const useToken = async (token: string) => {
    const response = await fetch(`${address}/mcp`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${token}`,
        accept: 'application/json, text/event-stream',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
    });
    return { status: response.status, text: await response.text() };
  };

  const listConnections = async () => {
    const { body } = await app.send('get', '/sessions').expect(200);
    return (body as { items: Session[] }).items.filter(
      ({ deviceName }) => deviceName !== null,
    );
  };

  const findEvents = async () =>
    (await app.prisma.event.findMany({ orderBy: { id: 'asc' } })).map(
      ({ name, source, data }) => ({ name, source, data }),
    );

  /** Neither token works any more. */
  const expectEnded = async (tokens: Tokens) => {
    expect((await useToken(tokens.access_token)).status).toBe(401);
    const response = await attempt.refresh(tokens.refresh_token);
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: 'invalid_grant' });
  };

  it('lets an MCP client find out how to connect, and connect', async () => {
    // The official client only knows the public addresses.
    const throughWebApp: typeof fetch = (input, init) => {
      const url = String(input instanceof Request ? input.url : input);
      return url.startsWith(`${PUBLIC_API}/`)
        ? fetch(url.replace(PUBLIC_API, address), init)
        : Promise.resolve(new Response(null, { status: 404 }));
    };
    let verifier = '';
    let tokens: OAuthTokens | undefined;
    let next: URL | undefined;
    const redirectUrl = CLAUDE.redirect_uris[0] ?? '';
    const authProvider: OAuthClientProvider = {
      redirectUrl,
      clientMetadata: { redirect_uris: [redirectUrl] },
      clientMetadataUrl: CLAUDE.client_id,
      clientInformation: () => ({ client_id: CLAUDE.client_id }),
      saveCodeVerifier: (value) => void (verifier = value),
      codeVerifier: () => verifier,
      saveTokens: (value) => void (tokens = value),
      tokens: () => tokens,
      redirectToAuthorization: (url) => void (next = url),
    };
    const connect = async () => {
      const client = new Client({ name: 'test', version: '1.0.0' });
      const transport = new StreamableHTTPClientTransport(new URL(MCP), {
        authProvider,
        fetch: throughWebApp,
      });
      await client.connect(transport);
      return client;
    };
    await expect(connect()).rejects.toThrow();
    expect(next?.href).toMatch(`${PUBLIC_API}/oauth/auth?`);

    const id = await attempt.reachApproval(
      Object.fromEntries(next?.searchParams ?? []),
    );
    const answer = await attempt.answer(id, 'approve');
    await auth(authProvider, {
      serverUrl: MCP,
      resourceMetadataUrl: new URL(
        `${PUBLIC_API}/.well-known/oauth-protected-resource/mcp`,
      ),
      authorizationCode: answer.get('code') ?? '',
      iss: answer.get('iss') ?? undefined,
      fetchFn: throughWebApp,
    });
    const client = await connect();
    expect((await client.listTools()).tools).toHaveLength(20);
    await client.close();
  });

  it('says what the app is and what it asks for', async () => {
    const id = await attempt.reachApproval({ scope: 'tasks:read' });
    expect(await (await attempt.request(id)).json()).toEqual({
      app: 'Claude',
      permissions: ['tasks:read'],
    });
  });

  it('only allows what was asked for', async () => {
    const { access_token } = await attempt.connect({ scope: 'tasks:read' });
    const { text } = await useToken(access_token);
    expect(text).toContain('"name":"list_tasks"');
    for (const tool of [
      'create_task',
      'update_task',
      'add_to_task_description',
      'list_projects',
      'list_areas',
      'list_notes',
      'create_note',
      'list_books',
      'create_book',
      'update_book_status',
      'list_birthdays',
      'create_birthday',
      'update_birthday',
    ]) {
      expect(text).not.toContain(`"name":"${tool}"`);
    }
  });

  it('only allows changing tasks with permission to read them', async () => {
    for (const [scope, isAllowed] of [
      ['tasks:read tasks:update', true],
      ['tasks:read tasks:create', false],
      ['tasks:create tasks:update', false],
    ] as const) {
      const claude = new Attempt(address, { token: app.token });
      const { access_token } = await claude.connect({ scope });
      const { text } = await useToken(access_token);
      expect(text.includes('"name":"update_task"')).toBe(isAllowed);
    }
  });

  it('only allows adding to descriptions with its own permission', async () => {
    for (const [scope, isAllowed] of [
      ['tasks:read tasks:add_to_descriptions', true],
      // What was approved before there was a permission for it.
      ['tasks:read tasks:create tasks:update', false],
      ['tasks:update tasks:add_to_descriptions', false],
    ] as const) {
      const claude = new Attempt(address, { token: app.token });
      const { access_token } = await claude.connect({ scope });
      const { text } = await useToken(access_token);
      expect(text.includes('"name":"add_to_task_description"')).toBe(isAllowed);
    }
  });

  it('only allows changing books with permission to read them', async () => {
    for (const [scope, isAllowed] of [
      ['books:read books:update_status', true],
      ['books:read books:create', false],
      ['books:create books:update_status', false],
    ] as const) {
      const claude = new Attempt(address, { token: app.token });
      const { access_token } = await claude.connect({ scope });
      const { text } = await useToken(access_token);
      expect(text.includes('"name":"update_book_status"')).toBe(isAllowed);
    }
  });

  it('only allows changing birthdays with permission to read them', async () => {
    for (const [scope, isAllowed] of [
      ['birthdays:read birthdays:update', true],
      ['birthdays:read birthdays:create', false],
      ['birthdays:create birthdays:update', false],
    ] as const) {
      const claude = new Attempt(address, { token: app.token });
      const { access_token } = await claude.connect({ scope });
      const { text } = await useToken(access_token);
      expect(text.includes('"name":"update_birthday"')).toBe(isAllowed);
    }
  });

  it('only allows searching with permission to read everything', async () => {
    const all =
      'tasks:read projects:read areas:read notes:read books:read birthdays:read';
    for (const [scope, isAllowed] of [
      [all, true],
      [all.replace('notes:read', 'notes:create'), false],
      [all.replace('birthdays:read', 'birthdays:create'), false],
    ] as const) {
      const claude = new Attempt(address, { token: app.token });
      const { access_token } = await claude.connect({ scope });
      const { text } = await useToken(access_token);
      expect(text.includes('"name":"search"')).toBe(isAllowed);
    }
  });

  it('connects Claude Code, which listens on any port', async () => {
    const claudeCode = new Attempt(address, {
      token: app.token,
      app: CLAUDE_CODE,
      redirectUri: 'http://localhost:51234/callback',
    });
    const { access_token } = await claudeCode.connect();
    expect((await useToken(access_token)).status).toBe(200);
    const connections = await listConnections();
    expect(connections).toMatchObject([{ deviceName: 'Claude Code' }]);
    // The owner approved it in the web app, or here with a token.
    expect(await findEvents()).toEqual([
      {
        name: 'session.started',
        source: 'android',
        data: {
          sessionId: connections[0]?.id,
          client: 'claude',
          appName: 'Claude Code',
        },
      },
    ]);
  });

  it('ends when it is signed out like any other device', async () => {
    const tokens = await attempt.connect();
    expect((await useToken(tokens.access_token)).status).toBe(200);
    const [connection] = await listConnections();
    expect(connection?.deviceName).toBe('Claude');
    await app.send('delete', `/sessions/${connection?.id}`).expect(204);
    await expectEnded(tokens);
    expect(
      await app.prisma.oAuthRecord.count({
        where: { sessionId: { not: null } },
      }),
    ).toBe(0);
  });

  it('ends when it has not been used for too long', async () => {
    const tokens = await attempt.connect();
    await app.prisma.session.updateMany({
      where: { deviceName: 'Claude' },
      data: { expiresAt: new Date('2026-01-01T00:00:00Z') },
    });
    await expectEnded(tokens);
  });

  it('stops working if the user is no longer the owner', async () => {
    const { access_token } = await attempt.connect();
    await app.prisma.user.update({
      where: { email: 'owner@example.com' },
      data: { email: 'previous-owner@example.com' },
    });
    expect((await useToken(access_token)).status).toBe(401);
  });

  it('replaces the refresh token each time', async () => {
    const first = await attempt.connect();
    const [connection] = await listConnections();
    const response = await attempt.refresh(first.refresh_token);
    const second = (await response.json()) as Tokens;
    expect((await useToken(second.access_token)).status).toBe(200);
    // Someone else may have a copy, so nobody can continue.
    expect((await attempt.refresh(first.refresh_token)).status).toBe(400);
    await expectEnded(second);
    expect(await listConnections()).toEqual([]);
    const [, ...ended] = await findEvents();
    expect(ended).toEqual([
      {
        name: 'session.ended',
        source: 'claude',
        data: { sessionId: connection?.id, reason: 'revoked' },
      },
    ]);
  });

  it('gives tokens only once for a code, and only to who asked', async () => {
    const id = await attempt.reachApproval();
    const code = (await attempt.answer(id, 'approve')).get('code') ?? '';
    expect((await attempt.redeem(code, 'a'.repeat(43))).status).toBe(400);
    const other = new Attempt(address, { token: app.token });
    const otherId = await other.reachApproval();
    const otherCode =
      (await other.answer(otherId, 'approve')).get('code') ?? '';
    expect((await other.redeem(otherCode)).status).toBe(200);
    expect((await other.redeem(otherCode)).status).toBe(400);
  });

  it('gives nothing if the owner cancels', async () => {
    const id = await attempt.reachApproval();
    const answer = await attempt.answer(id, 'cancel');
    expect(answer.get('error')).toBe('access_denied');
    expect(answer.get('code')).toBeNull();
    expect(await listConnections()).toEqual([]);
  });

  it('asks every time, even straight after approving', async () => {
    await attempt.connect();
    const tokens = await attempt.connect();
    expect((await useToken(tokens.access_token)).status).toBe(200);
    expect(await listConnections()).toHaveLength(2);
  });

  it('only connects once if it is approved twice at the same time', async () => {
    const id = await attempt.reachApproval();
    const responses = await Promise.all([
      attempt.request(id, 'approve'),
      attempt.request(id, 'approve'),
    ]);
    expect(responses.map(({ status }) => status).sort()).toEqual([200, 404]);
    expect(await listConnections()).toHaveLength(1);
  });

  it('can continue after the API restarts', async () => {
    const id = await attempt.reachApproval();
    const restarted = await createApp();
    try {
      await restarted.listen(0, '127.0.0.1');
      attempt.moveTo(await restarted.getUrl());
      const answer = await attempt.answer(id, 'approve');
      expect((await attempt.redeem(answer.get('code') ?? '')).status).toBe(200);
    } finally {
      await restarted.close();
    }
  });

  it('can only be approved by someone who is signed in', async () => {
    const signedOut = new Attempt(address, {});
    const id = await signedOut.reachApproval();
    expect((await signedOut.request(id)).status).toBe(401);
    expect((await signedOut.request(id, 'approve')).status).toBe(401);
  });

  it('can only be approved once, in the browser that started it', async () => {
    const id = await attempt.reachApproval();
    const other = new Attempt(address, { token: app.token });
    expect((await other.request(id, 'approve')).status).toBe(404);
    await other.reachApproval();
    expect((await other.request(id, 'approve')).status).toBe(404);
    expect((await attempt.request(id, 'approve')).status).toBe(200);
    expect((await attempt.request(id, 'approve')).status).toBe(404);
  });

  it.each([
    [
      'an unknown app',
      {
        client_id: OTHER_APP.client_id,
        redirect_uri: OTHER_APP.redirect_uris[0],
      },
    ],
    ['an unknown address', { redirect_uri: 'https://example.com/callback' }],
  ])('refuses %s without going back to it', async (_, changes) => {
    const response = await attempt.start(changes);
    expect(response.status).toBe(400);
    expect(response.headers.get('location')).toBeNull();
    expect(await response.text()).toMatch(/^Could not connect/);
  });

  it.each([
    ['no proof of who asked', { code_challenge: undefined }],
    ['another server', { resource: 'https://example.com/mcp' }],
    ['no permissions', { scope: undefined }],
    ['no permissions that exist', { scope: 'offline_access tasks:delete' }],
    ['a question about who the user is', { scope: 'openid tasks:read' }],
    ['text that cannot be saved', { state: 'a\0b' }],
  ])('refuses a request with %s', async (_, changes) => {
    const location = (await attempt.start(changes)).headers.get('location');
    expect(location).toMatch(`${CLAUDE.redirect_uris[0]}?error=`);
    expect(location).not.toContain('error=server_error');
    expect(await app.prisma.oAuthRecord.count()).toBe(0);
  });

  it("keeps Claude's tokens and the owner's sessions apart", async () => {
    const { access_token } = await attempt.connect();
    for (const path of ['/tasks', '/notes', '/sessions', '/auth/me']) {
      await app
        .sendSignedOut('get', path)
        .auth(access_token, { type: 'bearer' })
        .expect(401);
    }
    expect((await useToken(app.token)).status).toBe(401);
  });

  it('never saves a token', async () => {
    const id = await attempt.reachApproval();
    const code = (await attempt.answer(id, 'approve')).get('code') ?? '';
    const tokens = (await (await attempt.redeem(code)).json()) as Tokens;
    const saved = JSON.stringify([
      await app.prisma.oAuthRecord.findMany(),
      await app.prisma.session.findMany(),
    ]);
    expect(saved).toContain(CLAUDE.client_id);
    for (const secret of [code, tokens.access_token, tokens.refresh_token]) {
      expect(secret).toMatch(/^[\w-]{43}$/);
      expect(saved).not.toContain(secret);
    }
  });

  it('clears away attempts that were abandoned', async () => {
    await attempt.reachApproval();
    await app.prisma.oAuthRecord.updateMany({
      data: { expiresAt: new Date('2026-01-01T00:00:00Z') },
    });
    await new Attempt(address, {}).reachApproval();
    const expired = await app.prisma.oAuthRecord.count({
      where: { expiresAt: { lt: new Date('2026-01-02T00:00:00Z') } },
    });
    expect(expired).toBe(0);
  });

  it('does not believe a request about its own address', async () => {
    const response = await fetch(
      `${address}/oauth/.well-known/openid-configuration`,
      { headers: { 'x-forwarded-host': 'example.com' } },
    );
    const metadata = (await response.json()) as Record<string, unknown>;
    expect(JSON.stringify(metadata)).not.toContain('example.com');
    expect(metadata).toMatchObject({
      issuer: `${PUBLIC_API}/oauth`,
      token_endpoint: `${PUBLIC_API}/oauth/token`,
      // Claude needs both of these to use its own document.
      client_id_metadata_document_supported: true,
      token_endpoint_auth_methods_supported: ['none'],
      scopes_supported: [
        'tasks:read',
        'tasks:create',
        'tasks:update',
        'tasks:add_to_descriptions',
        'projects:read',
        'areas:read',
        'notes:read',
        'notes:create',
        'books:read',
        'books:create',
        'books:update_status',
        'birthdays:read',
        'birthdays:create',
        'birthdays:update',
        'offline_access',
      ],
    });
  });
});
