import {
  createParamDecorator,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import { Provider } from 'oidc-provider';
import type { AuthenticatedRequest } from '../auth/auth.guard.js';
import { SessionService } from '../auth/session.service.js';
import { rememberSource } from '../request-context/request-context.js';
import type { Env } from '../config/env.js';
import { toAddresses } from '../oauth/oauth-provider.js';
import {
  PERMISSIONS,
  toPermissions,
  type Permission,
} from '../oauth/permissions.js';

type McpRequest = AuthenticatedRequest & { permissions: Permission[] };

/**
 * Only accepts tokens that were given to an app for the MCP server. Those do
 * not work on the rest of the API, and sessions' own tokens do not work here.
 */
@Injectable()
export class McpAuthGuard implements CanActivate {
  private readonly addresses: ReturnType<typeof toAddresses>;

  constructor(
    private readonly provider: Provider,
    private readonly sessions: SessionService,
    config: ConfigService<Env, true>,
  ) {
    this.addresses = toAddresses(config);
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const request = http.getRequest<McpRequest>();
    const value = /^Bearer (\S+)$/i.exec(
      request.headers.authorization ?? '',
    )?.[1];
    const token = value && (await this.provider.AccessToken.find(value));
    // The session is checked on each request, as for any other, so that signing
    // it out takes effect straight away.
    const session =
      token && token.aud === this.addresses.mcp && token.grantId
        ? await this.sessions.findForApp(token.grantId)
        : null;
    if (!token || !session) {
      // Tells the app where to get a token, and what to ask for.
      const details = [
        ...(value ? ['error="invalid_token"'] : []),
        `resource_metadata="${this.addresses.mcpMetadata}"`,
        `scope="${PERMISSIONS.join(' ')}"`,
      ];
      http
        .getResponse<Response>()
        .setHeader('WWW-Authenticate', `Bearer ${details.join(', ')}`);
      throw new UnauthorizedException('Not connected');
    }
    await this.sessions.extend(session);
    request.session = session;
    rememberSource('claude');
    request.permissions = toPermissions(token.scope);
    return true;
  }
}

/** What the owner let the app do. */
export const Permissions = createParamDecorator(
  (_: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<McpRequest>().permissions,
);
