import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import type { Env } from '../config/env.js';
import { rememberSource } from '../request-context/request-context.js';
import { AuthCookies } from './auth-cookies.js';
import { IS_PUBLIC } from './public.decorator.js';
import { SessionService } from './session.service.js';

export type CurrentSession = NonNullable<
  Awaited<ReturnType<SessionService['find']>>
>;
export type AuthenticatedRequest = Request & { session: CurrentSession };

const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS'];

@Injectable()
export class AuthGuard implements CanActivate {
  private readonly origin: string;

  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionService,
    private readonly cookies: AuthCookies,
    config: ConfigService<Env, true>,
  ) {
    this.origin = new URL(config.get('PUBLIC_API_URL', { infer: true })).origin;
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const { authorization } = request.headers;
    const token =
      authorization === undefined
        ? this.cookies.getSession(request)
        : /^Bearer (\S+)$/i.exec(authorization)?.[1];
    const session = token ? await this.sessions.find(token) : null;
    if (!session) throw new UnauthorizedException('Not signed in');

    // Browsers attach cookies to requests made by other sites, so a change
    // made with a cookie must come from our own pages.
    if (
      authorization === undefined &&
      !SAFE_METHODS.includes(request.method) &&
      request.headers.origin !== this.origin
    ) {
      throw new ForbiddenException('Cross-site request rejected');
    }

    const extended = await this.sessions.extend(session);
    if (extended && token && authorization === undefined) {
      const response = context.switchToHttp().getResponse<Response>();
      this.cookies.setSession(response, token);
    }

    request.session = session;
    // Browsers use the cookie, and only the Android app has a token of its own.
    rememberSource(authorization === undefined ? 'web' : 'android');
    return true;
  }
}
