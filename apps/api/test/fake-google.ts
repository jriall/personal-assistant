import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { exportJWK, generateKeyPair, SignJWT, type JWTPayload } from 'jose';

/** A local OpenID Connect provider, so tests exercise the real protocol. */
export async function startFakeGoogle() {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const { privateKey: otherKey } = await generateKeyPair('RS256');
  const jwk = { ...(await exportJWK(publicKey)), kid: 'key', alg: 'RS256' };
  const grants = new Map<string, { challenge: string; idToken: string }>();

  const server = createServer(async (request, response) => {
    const send = (status: number, body: unknown) =>
      response
        .writeHead(status, { 'content-type': 'application/json' })
        .end(JSON.stringify(body));

    if (request.url === '/.well-known/openid-configuration') {
      return send(200, {
        issuer,
        authorization_endpoint: `${issuer}/authorize`,
        token_endpoint: `${issuer}/token`,
        jwks_uri: `${issuer}/jwks`,
        response_types_supported: ['code'],
        subject_types_supported: ['public'],
        id_token_signing_alg_values_supported: ['RS256'],
      });
    }
    if (request.url === '/jwks') return send(200, { keys: [jwk] });

    let body = '';
    for await (const chunk of request) body += chunk;
    const form = new URLSearchParams(body);
    const code = form.get('code') ?? '';
    const grant = grants.get(code);
    grants.delete(code);
    const challenge = createHash('sha256')
      .update(form.get('code_verifier') ?? '')
      .digest('base64url');
    if (!grant || grant.challenge !== challenge) {
      return send(400, { error: 'invalid_grant' });
    }
    send(200, {
      access_token: 'access',
      token_type: 'Bearer',
      expires_in: 3600,
      id_token: grant.idToken,
    });
  });
  await new Promise<void>((resolve) =>
    server.listen(0, '127.0.0.1', () => resolve()),
  );
  const issuer = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  type Options = { wrongKey?: boolean; expires?: string };
  const sign = (
    claims: JWTPayload,
    { wrongKey = false, expires = '5m' }: Options = {},
  ) =>
    new SignJWT({
      iss: issuer,
      sub: 'google-user',
      email: 'owner@example.com',
      email_verified: true,
      name: 'Test Owner',
      ...claims,
    })
      .setProtectedHeader({ alg: 'RS256', kid: 'key' })
      .setIssuedAt()
      .setExpirationTime(expires)
      .sign(wrongKey ? otherKey : privateKey);

  return {
    issuer,
    /** Signs an ID token as Google does for the Android app. */
    idToken: (audience: string, claims: JWTPayload = {}, options?: Options) =>
      sign({ aud: audience, nonce: crypto.randomUUID(), ...claims }, options),
    /** Acts as the user approving sign-in, and returns the callback's query. */
    async approve(
      authorizationUrl: string,
      claims: JWTPayload = {},
      options?: Options,
    ) {
      const params = new URL(authorizationUrl).searchParams;
      const code = crypto.randomUUID();
      const idToken = await sign(
        {
          aud: params.get('client_id') ?? '',
          nonce: params.get('nonce'),
          ...claims,
        },
        options,
      );
      grants.set(code, {
        challenge: params.get('code_challenge') ?? '',
        idToken,
      });
      return { code, state: params.get('state') ?? '' };
    },
    stop: () => new Promise((resolve) => server.close(resolve)),
  };
}
