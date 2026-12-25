import {
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as oidc from 'openid-client';
import type { Env } from '../config/env.js';

/** Overridden in tests, which run their own identity provider. */
export const GOOGLE_ISSUER = Symbol('GOOGLE_ISSUER');

/** Values that tie Google's response to the browser that started sign-in. */
export interface SignInAttempt {
  state: string;
  nonce: string;
  codeVerifier: string;
}

@Injectable()
export class GoogleService {
  private readonly logger = new Logger(GoogleService.name);
  private readonly callbackUrl: string;
  private client?: Promise<oidc.Configuration>;

  constructor(
    private readonly config: ConfigService<Env, true>,
    @Inject(GOOGLE_ISSUER) private readonly issuer: string,
  ) {
    const url = config.get('PUBLIC_API_URL', { infer: true });
    this.callbackUrl = `${url}/auth/google/callback`;
  }

  async start(): Promise<{ url: string; attempt: SignInAttempt }> {
    const client = await this.getClient();
    const attempt = {
      state: oidc.randomState(),
      nonce: oidc.randomNonce(),
      codeVerifier: oidc.randomPKCECodeVerifier(),
    };
    const url = oidc.buildAuthorizationUrl(client, {
      redirect_uri: this.callbackUrl,
      scope: 'openid email',
      state: attempt.state,
      nonce: attempt.nonce,
      code_challenge: await oidc.calculatePKCECodeChallenge(
        attempt.codeVerifier,
      ),
      code_challenge_method: 'S256',
      prompt: 'select_account',
    });
    return { url: url.href, attempt };
  }

  /** Verifies Google's response and returns the ID token's claims. */
  async finish(query: string, attempt: SignInAttempt): Promise<oidc.IDToken> {
    const client = await this.getClient();
    const url = new URL(this.callbackUrl);
    url.search = query;
    try {
      const tokens = await oidc.authorizationCodeGrant(client, url, {
        expectedState: attempt.state,
        expectedNonce: attempt.nonce,
        pkceCodeVerifier: attempt.codeVerifier,
        idTokenExpected: true,
      });
      const claims = tokens.claims();
      if (claims) return claims;
    } catch (error) {
      // Log only the message: the error object can hold codes and tokens.
      this.logger.warn(`Sign-in rejected: ${messageOf(error)}`);
    }
    throw new UnauthorizedException('Sign-in failed');
  }

  private async getClient(): Promise<oidc.Configuration> {
    this.client ??= this.discover();
    try {
      return await this.client;
    } catch (error) {
      this.client = undefined; // Try again on the next request.
      this.logger.error(`Google is unavailable: ${messageOf(error)}`);
      throw new ServiceUnavailableException('Google sign-in is unavailable');
    }
  }

  private discover() {
    const issuer = new URL(this.issuer);
    return oidc.discovery(
      issuer,
      this.config.get('GOOGLE_CLIENT_ID', { infer: true }),
      this.config.get('GOOGLE_CLIENT_SECRET', { infer: true }),
      undefined,
      {
        execute: [
          // Check the ID token's signature as well as its claims.
          oidc.enableNonRepudiationChecks,
          // Only the test identity provider uses plain HTTP.
          ...(issuer.protocol === 'http:' ? [oidc.allowInsecureRequests] : []),
        ],
      },
    );
  }
}

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : 'unknown error';
