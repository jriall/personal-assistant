import { createHash, randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { signIn } from './database';
import { expect, test } from './test';

test('connect Claude Code, then disconnect it', async ({
  context,
  page,
  baseURL,
}) => {
  // Claude Code listens on the same computer for the browser to come back.
  const claude = createServer((_, response) => response.end('Connected'));
  await new Promise<void>((resolve) => claude.listen(0, 'localhost', resolve));
  const { port } = claude.address() as AddressInfo;
  try {
    // It is only given the server's address, and finds the rest from there.
    const server = await page.request.get(
      '/.well-known/oauth-protected-resource/api/mcp',
    );
    const { resource, authorization_servers } = (await server.json()) as {
      resource: string;
      authorization_servers: string[];
    };
    expect(authorization_servers).toEqual([`${baseURL}/api/oauth`]);
    const oauth = await page.request.get(
      '/.well-known/oauth-authorization-server/api/oauth',
    );
    const { authorization_endpoint, token_endpoint } =
      (await oauth.json()) as Record<string, string>;
    const app = {
      client_id: 'https://claude.ai/oauth/claude-code-client-metadata',
      redirect_uri: `http://localhost:${port}/callback`,
      resource,
    };
    const verifier = randomBytes(32).toString('base64url');
    const start = () =>
      page.goto(
        `${authorization_endpoint}?${new URLSearchParams({
          ...app,
          response_type: 'code',
          scope:
            'tasks:read tasks:create tasks:update tasks:add_to_descriptions projects:read areas:read notes:read notes:create books:read books:create books:update_status birthdays:read birthdays:create birthdays:update offline_access',
          code_challenge: createHash('sha256')
            .update(verifier)
            .digest('base64url'),
          code_challenge_method: 'S256',
        })}`,
      );

    // Signed out for now. Signing in later would empty the database.
    await signIn(context, baseURL ?? '');
    const session = await context.cookies();
    await context.clearCookies();

    // Signing in must come back here. Google does not allow automated sign-in,
    // so the API's tests cover the rest of it.
    await start();
    await expect(page).toHaveURL(/\/sign-in\?connect=[\w-]{43}$/);
    const id = new URL(page.url()).searchParams.get('connect') ?? '';
    await expect(
      page.getByRole('link', { name: 'Sign in with Google' }),
    ).toHaveAttribute('href', `/api/auth/google?connect=${id}`);

    await context.addCookies(session);
    await page.goto(`/connect/${id}`);
    await expect(
      page.getByRole('heading', { name: 'Claude Code wants to connect' }),
    ).toBeVisible();
    await expect(page.getByRole('listitem')).toHaveText([
      /^See all your tasks/,
      /^Create tasks/,
      /^Change your tasks/,
      /^Add to the end of the descriptions of your tasks/,
      /^See all your projects/,
      /^See all your areas/,
      /^See all your notes/,
      /^Create notes/,
      /^See all your books/,
      /^Create books/,
      /^Change the status/,
      /^See all your birthdays/,
      /^Create birthdays/,
      /^Change the name and date of your birthdays/,
    ]);
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(page).toHaveURL(/\/callback\?error=access_denied/);

    await start();
    await page.getByRole('button', { name: 'Allow' }).click();
    await expect(page.getByText('Connected')).toBeVisible();
    const code = new URL(page.url()).searchParams.get('code') ?? '';
    const reply = await page.request.post(token_endpoint ?? '', {
      form: {
        ...app,
        grant_type: 'authorization_code',
        code,
        code_verifier: verifier,
      },
    });
    const { access_token } = (await reply.json()) as { access_token: string };
    const listTools = () =>
      page.request.post('/api/mcp', {
        headers: {
          authorization: `Bearer ${access_token}`,
          accept: 'application/json, text/event-stream',
        },
        data: { jsonrpc: '2.0', id: 1, method: 'tools/list' },
      });
    expect(await (await listTools()).text()).toContain('create_task');

    await page.goto('/devices');
    await page.getByRole('button', { name: 'Sign out Claude Code' }).click();
    await expect(
      page.getByRole('cell', { name: 'Claude Code', exact: true }),
    ).toBeHidden();
    expect((await listTools()).status()).toBe(401);
  } finally {
    claude.close();
  }
});
