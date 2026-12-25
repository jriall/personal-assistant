import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { GoogleService, type SignInAttempt } from './google.service.js';
import { sameEmail, SessionService } from './session.service.js';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly google: GoogleService,
    private readonly sessions: SessionService,
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /** Completes sign-in and returns a new session token. */
  async signIn(query: string, attempt: SignInAttempt): Promise<string> {
    const claims = await this.google.finish(query, attempt);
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
    const user = await this.prisma.user.upsert({
      where: { email },
      create: { email },
      update: {},
    });
    return this.sessions.create(user.id);
  }
}
