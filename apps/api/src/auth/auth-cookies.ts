import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CookieOptions, Request, Response } from 'express';
import type { Env } from '../config/env.js';
import type { SignInAttempt } from './google.service.js';
import { SESSION_LIFETIME_MS } from './session.service.js';

/** A sign-in that may have interrupted connecting an app. */
type SignIn = SignInAttempt & { connectionId?: string };

/**
 * Accepts only the ID of an attempt to connect, so that nobody can choose any
 * other page for a link to open after signing in.
 */
export const toConnectionId = (value: unknown) =>
  typeof value === 'string' && /^[\w-]{43}$/.test(value) ? value : undefined;

const SIGN_IN_LIFETIME_MS = 10 * 60 * 1000;

@Injectable()
export class AuthCookies {
  private readonly options: CookieOptions;
  private readonly sessionName: string;
  private readonly signInName: string;

  constructor(config: ConfigService<Env, true>) {
    const url = config.get('PUBLIC_API_URL', { infer: true });
    const secure = url.startsWith('https:');
    this.options = { httpOnly: true, sameSite: 'lax', secure, path: '/' };
    // Browsers only accept the __Host- prefix on secure cookies, and then
    // stop other subdomains from setting them.
    const prefix = secure ? '__Host-' : '';
    this.sessionName = `${prefix}session`;
    this.signInName = `${prefix}sign-in`;
  }

  getSession(request: Request): string | undefined {
    const value: unknown = request.cookies[this.sessionName];
    return typeof value === 'string' ? value : undefined;
  }

  setSession(response: Response, token: string) {
    response.cookie(this.sessionName, token, {
      ...this.options,
      maxAge: SESSION_LIFETIME_MS,
    });
  }

  clearSession(response: Response) {
    response.clearCookie(this.sessionName, this.options);
  }

  getSignIn(request: Request): SignIn | undefined {
    const value: unknown = request.cookies[this.signInName];
    if (typeof value !== 'object' || value === null) return undefined;
    const { state, nonce, codeVerifier, connectionId } = value as Record<
      string,
      unknown
    >;
    return typeof state === 'string' &&
      typeof nonce === 'string' &&
      typeof codeVerifier === 'string'
      ? {
          state,
          nonce,
          codeVerifier,
          connectionId: toConnectionId(connectionId),
        }
      : undefined;
  }

  setSignIn(response: Response, attempt: SignIn) {
    response.cookie(this.signInName, attempt, {
      ...this.options,
      maxAge: SIGN_IN_LIFETIME_MS,
    });
  }

  clearSignIn(response: Response) {
    response.clearCookie(this.signInName, this.options);
  }
}
