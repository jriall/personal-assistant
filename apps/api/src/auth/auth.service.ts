import {
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { rememberSource } from '../request-context/request-context.js';
import { GoogleService, type SignInAttempt } from './google.service.js';
import { hash, sameEmail, SessionService } from './session.service.js';

/**
 * How long used ID tokens are remembered after they expire. A token can expire
 * just after it is checked, and must still be recognised as used.
 */
const KEEP_USED_FOR_MS = 5 * 60 * 1000;

/** What an ID token says about the user. */
type Claims = {
  email?: unknown;
  email_verified?: unknown;
  name?: unknown;
  exp?: number;
};

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly google: GoogleService,
    private readonly sessions: SessionService,
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /** Completes sign-in in a browser and returns a new session token. */
  async signIn(
    query: string,
    attempt: SignInAttempt,
    deviceName?: string,
  ): Promise<string> {
    const user = await this.findOwner(await this.google.finish(query, attempt));
    // The guard could not tell, because nobody was signed in yet.
    rememberSource('web');
    return this.sessions.create(user.id, 'web', deviceName);
  }

  /** Exchanges an ID token from the Android app for a new session token. */
  async signInWithIdToken(
    idToken: string,
    deviceName: string,
  ): Promise<string> {
    const claims = await this.google.verifyIdToken(idToken);
    const user = await this.findOwner(claims);
    await this.useOnce(idToken, claims);
    rememberSource('android');
    return this.sessions.create(user.id, 'android', deviceName);
  }

  private async findOwner(claims: Claims) {
    const owner = this.config.get('OWNER_EMAIL', { infer: true });
    if (
      claims.email_verified !== true ||
      typeof claims.email !== 'string' ||
      !sameEmail(claims.email, owner)
    ) {
      this.logger.warn('Sign-in rejected: not the owner');
      throw new ForbiddenException('This account is not allowed to sign in');
    }
    const email = owner.toLowerCase();
    // Google may leave the name out, which must not remove a saved one.
    const name =
      (typeof claims.name === 'string' && claims.name.trim()) || undefined;
    return this.prisma.user.upsert({
      where: { email },
      create: { email, name },
      // Not empty, because Prisma would then look for the user before creating
      // it, and fail if another sign-in created it in between.
      update: { email, name },
    });
  }

  private async useOnce(idToken: string, { exp = 0 }: Claims) {
    // The signature is left out because the same one can be written in more than
    // one way. It covers the rest of the token, which therefore cannot change.
    const signed = idToken.slice(0, idToken.lastIndexOf('.'));
    await this.prisma.usedIdToken.deleteMany({
      where: { expiresAt: { lte: new Date(Date.now() - KEEP_USED_FOR_MS) } },
    });
    const { count } = await this.prisma.usedIdToken.createMany({
      data: { hash: hash(signed), expiresAt: new Date(exp * 1000) },
      skipDuplicates: true,
    });
    if (count === 0) {
      this.logger.warn('Sign-in rejected: ID token already used');
      throw new UnauthorizedException('Sign-in failed');
    }
  }
}
