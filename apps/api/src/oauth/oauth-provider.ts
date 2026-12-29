import { generateKeyPairSync, hkdfSync } from 'node:crypto';
import { Logger, type FactoryProvider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  errors,
  interactionPolicy,
  Provider,
  type KoaContextWithOIDC,
} from 'oidc-provider';
import {
  SESSION_LIFETIME_MS,
  SessionService,
} from '../auth/session.service.js';
import type { Env } from '../config/env.js';
import { describeError } from '../errors/describe-error.js';
import { reportError } from '../errors/error-reports.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { OAuthAdapter } from './oauth-adapter.js';
import { PERMISSIONS, toPermissions } from './permissions.js';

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
 * Signs the cookies of an attempt to connect. It must stay the same when the
 * API restarts, so it is made from a secret that the API already has.
 */
const toCookieKey = (config: ConfigService<Env, true>) =>
  Buffer.from(
    hkdfSync(
      'sha256',
      config.get('GOOGLE_CLIENT_SECRET', { infer: true }),
      '',
      'oauth-cookies',
      32,
    ),
  ).toString('base64url');

/** Refuses what could never connect, before anything is saved or shown. */
function checkRequest({ oidc }: KoaContextWithOIDC) {
  const params = Object.values(oidc.params ?? {});
  // PostgreSQL cannot save this character.
  if (params.some((value) => String(value).includes('\0'))) {
    throw new errors.InvalidRequest('a parameter has an invalid character');
  }
  if (oidc.requestParamScopes.has('openid')) {
    throw new errors.InvalidScope('openid is not supported', 'openid');
  }
  if (toPermissions(oidc.params?.scope).length === 0) {
    throw new errors.InvalidScope('no permissions were requested', '');
  }
  return interactionPolicy.Check.NO_NEED_TO_PROMPT;
}

function createPolicy() {
  const policy = interactionPolicy.base();
  policy
    .get('login')
    ?.checks.add(
      new interactionPolicy.Check('request', 'can connect', checkRequest),
    );
  return policy;
}

/**
 * Lets Claude connect with OAuth, so that it has its own limited tokens. The
 * owner signs in and approves on the web app: see `ConnectionsService`.
 */
function createProvider(
  config: ConfigService<Env, true>,
  prisma: PrismaService,
  sessions: SessionService,
  fetchApp: typeof fetch,
) {
  const logger = new Logger('OAuth');
  const { issuer, mcp } = toAddresses(config);
  const provider = new Provider(issuer, {
    adapter: (kind) => new OAuthAdapter(prisma, sessions, kind),
    fetch: fetchApp,

    // Signs nothing, because apps cannot ask who the user is, but the library
    // requires one.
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
      keys: [toCookieKey(config)],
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

    interactions: {
      policy: createPolicy(),
      url: (_, { uid }) => `/connect/${uid}`,
    },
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

  // Cloud Run may pause the API once it has replied, so wait for each report.
  const reports = new WeakMap<object, Promise<void>>();
  provider.use(async (ctx, next) => {
    await next();
    await reports.get(ctx);
  });
  provider.use(async (ctx, next) => {
    await next();
    // The library offers openid, which is refused, and not the permissions.
    if (ctx.oidc?.route === 'discovery') {
      ctx.body = {
        ...(ctx.body as object),
        scopes_supported: [...PERMISSIONS, 'offline_access'],
      };
    }
  });
  provider.on('server_error', (ctx, error) => {
    logger.error(describeError(error));
    reports.set(ctx, reportError(error));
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
  inject: [ConfigService, PrismaService, SessionService, APP_FETCH],
  useFactory: createProvider,
};
