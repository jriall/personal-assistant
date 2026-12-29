import {
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createRemoteJWKSet, errors, jwtVerify, type JWTPayload } from 'jose';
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
  private keys?: ReturnType<typeof createRemoteJWKSet>;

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
      // The profile is only for the user's name.
      scope: 'openid email profile',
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

  /** Verifies an ID token that Google gave to the Android app. */
  verifyIdToken(idToken: string): Promise<JWTPayload> {
    // The app asks for a token meant for the API, not for the app itself.
    const audience = this.config.get('GOOGLE_CLIENT_ID', { infer: true });
    return this.verify(idToken, audience, 'Sign-in');
  }

  /**
   * Verifies a token that Google gave to a service account, for one address of
   * the API. The caller must check which account it is.
   */
  verifyServiceToken(token: string, audience: string): Promise<JWTPayload> {
    return this.verify(token, audience, 'Authentication');
  }

  private async verify(
    token: string,
    audience: string,
    /** What is being verified, for the log. */
    subject: string,
  ): Promise<JWTPayload> {
    const { jwks_uri: keysUrl } = (await this.getClient()).serverMetadata();
    if (!keysUrl) throw new Error('Google did not say where its keys are');
    // Kept, because it caches the keys.
    this.keys ??= createRemoteJWKSet(new URL(keysUrl));
    try {
      const { payload } = await jwtVerify(token, this.keys, {
        algorithms: ['RS256'],
        // Google uses its address both with and without "https://".
        issuer: [this.issuer, this.issuer.replace('https://', '')],
        audience,
        requiredClaims: ['exp'],
      });
      return payload;
    } catch (error) {
      if (isInvalidToken(error)) {
        this.logger.warn(`${subject} rejected: ${messageOf(error)}`);
        throw new UnauthorizedException(`${subject} failed`);
      }
      this.logger.error(`Google's keys are unavailable: ${messageOf(error)}`);
      throw new ServiceUnavailableException('Google sign-in is unavailable', {
        cause: error,
      });
    }
  }

  private async getClient(): Promise<oidc.Configuration> {
    this.client ??= this.discover();
    try {
      return await this.client;
    } catch (error) {
      this.client = undefined; // Try again on the next request.
      this.logger.error(`Google is unavailable: ${messageOf(error)}`);
      throw new ServiceUnavailableException('Google sign-in is unavailable', {
        cause: error,
      });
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

/** Tells a bad token apart from a failure to fetch Google's keys. */
const isInvalidToken = (error: unknown) =>
  error instanceof errors.JOSEError &&
  !(error instanceof errors.JWKSTimeout) &&
  error.code !== 'ERR_JOSE_GENERIC';

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : 'unknown error';
