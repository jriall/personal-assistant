import { generateKeyPairSync, randomBytes } from 'node:crypto';
import { Logger, type FactoryProvider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { errors, Provider } from 'oidc-provider';
import { SESSION_LIFETIME_MS } from '../auth/session.service.js';
import type { Env } from '../config/env.js';
import { describeError } from '../errors/describe-error.js';
import { reportError } from '../errors/error-reports.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { OAuthAdapter } from './oauth-adapter.js';
import { PERMISSIONS } from './permissions.js';

/**
 * The only apps that can connect. Each ID is the address of a document that
 * Claude publishes about itself, which says where its users may be sent back.
 */
export const APPS: ReadonlyMap<string, string> = new Map([
  // Claude on the web, desktop and phone.
  ['https://claude.ai/oauth/mcp-oauth-client-metadata', 'Claude'],
  ['https://claude.ai/oauth/claude-code-client-metadata', 'Claude Code'],
]);

/** Overridden in tests, which must not use the network. */
export const APP_FETCH = Symbol('APP_FETCH');

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Addresses as other programs see them, all on the web app's origin. */
export const toAddresses = (config: ConfigService<Env, true>) => {
  const api = config.get('PUBLIC_API_URL', { infer: true });
  return {
    issuer: `${api}/oauth`,
    mcp: `${api}/mcp`,
    // Where MCP clients learn how to connect.
    mcpMetadata: `${api}/.well-known/oauth-protected-resource/mcp`,
  };
};

/**
 * Lets Claude connect with OAuth, so that it has its own limited tokens. The
 * owner signs in and approves on the web app: see `ConnectionsService`.
 */
function createProvider(
  config: ConfigService<Env, true>,
  prisma: PrismaService,
  fetchApp: typeof fetch,
) {
  const logger = new Logger('OAuth');
  const { issuer, mcp } = toAddresses(config);
  const provider = new Provider(issuer, {
    adapter: (kind) => new OAuthAdapter(prisma, kind),
    fetch: fetchApp,

    // These need not outlive the process. The key signs nothing, because apps
    // cannot ask who the user is, but the library requires one. The other
    // protects cookies while the owner approves, who can start again. With more
    // than one instance of the API, they would need to share it.
    jwks: {
      keys: [
        {
          ...generateKeyPairSync('ec', {
            namedCurve: 'P-256',
          }).privateKey.export({ format: 'jwk' }),
          alg: 'ES256',
          use: 'sig',
        },
      ],
    },
    clientDefaults: { id_token_signed_response_alg: 'ES256' },
    cookies: {
      keys: [randomBytes(32).toString('base64url')],
      // Both the page and the API need the one for the current attempt.
      short: { path: '/', httpOnly: true, sameSite: 'lax' },
    },

    features: {
      devInteractions: { enabled: false },
      rpInitiatedLogout: { enabled: false },
      userinfo: { enabled: false },
      revocation: { enabled: true },
      // Experimental, so its minor versions can change it.
      clientIdMetadataDocument: {
        enabled: true,
        ack: 'draft-03',
        allowFetch: (_, id) => APPS.has(id),
        allowClient: (_, client) => APPS.has(client.clientId),
      },
      // Every token is only for the MCP server.
      resourceIndicators: {
        enabled: true,
        defaultResource: () => mcp,
        useGrantedResource: () => true,
        getResourceServerInfo: (_, resource) => {
          if (resource !== mcp) throw new errors.InvalidTarget();
          return {
            scope: PERMISSIONS.join(' '),
            accessTokenFormat: 'opaque',
          };
        },
      },
    },
    clientAuthMethods: ['none'],
    responseTypes: ['code'],
    scopes: ['offline_access'],
    pkce: { required: () => true },

    issueRefreshToken: (_, client) => client.grantTypeAllowed('refresh_token'),
    rotateRefreshToken: true,
    expiresWithSession: () => false,
    ttl: {
      Interaction: 10 * MINUTE,
      Session: 10 * MINUTE,
      AuthorizationCode: MINUTE,
      AccessToken: HOUR,
      RefreshToken: SESSION_LIFETIME_MS / 1000,
      // The connection's session decides when it ends.
      Grant: 3650 * DAY,
    },

    interactions: { url: (_, { uid }) => `/connect/${uid}` },
    // Otherwise approving once would approve the same app's later requests.
    loadExistingGrant: ({ oidc }) => {
      const grantId = oidc.result?.consent?.grantId;
      return grantId ? oidc.provider.Grant.find(grantId) : undefined;
    },
    findAccount: (_, id) => ({
      accountId: id,
      claims: () => ({ sub: id }),
    }),
    renderError: (ctx) => {
      ctx.type = 'text/plain';
      ctx.body = 'Could not connect. Go back to Claude and try again.';
    },
  });
  // The headers are set by `OAuthController`, not by whoever sent the request.
  provider.proxy = true;

  provider.on('server_error', (_, error) => {
    logger.error(describeError(error));
    void reportError(error);
  });
  // Not the message, which can repeat what was sent.
  const onRefused = (_: unknown, { name }: Error) =>
    logger.warn(`Request refused: ${name}`);
  provider.on('authorization.error', onRefused);
  provider.on('grant.error', onRefused);
  return provider;
}

export const OAUTH_PROVIDER: FactoryProvider<Provider> = {
  provide: Provider,
  inject: [ConfigService, PrismaService, APP_FETCH],
  useFactory: createProvider,
};
