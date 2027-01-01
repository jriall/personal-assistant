import {
  ForbiddenException,
  Logger,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import type { Env } from '../config/env.js';
import { rememberSource } from '../request-context/request-context.js';
import type { GoogleService } from './google.service.js';

/**
 * Only accepts a token that Google signed for one service account, and for one
 * endpoint. Anyone can reach the API's address, so nothing else protects what
 * Cloud Scheduler calls. Extend it for each scheduled endpoint.
 */
export abstract class SchedulerGuard implements CanActivate {
  private readonly logger = new Logger(this.constructor.name);
  private readonly account: string | undefined;
  private readonly audience: string;

  constructor(
    private readonly google: GoogleService,
    config: ConfigService<Env, true>,
    /** The setting that holds the only account to accept. */
    setting:
      | 'NOTIFICATION_CHECKS_ACCOUNT'
      | 'MORNING_BRIEFING_ACCOUNT'
      | 'REMINDERS_ACCOUNT'
      | 'BOOK_COVERS_ACCOUNT',
    /** The endpoint's path, such as `/notification-checks`. */
    path: string,
  ) {
    this.account = config.get(setting, { infer: true });
    // Not the address that Cloud Scheduler calls, which the API does not know.
    // The job in infra/ sets the same value.
    this.audience = `${config.get('PUBLIC_API_URL', { infer: true })}${path}`;
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const { headers } = context.switchToHttp().getRequest<Request>();
    const token = /^Bearer (\S+)$/i.exec(headers.authorization ?? '')?.[1];
    if (!token) throw new UnauthorizedException('A token is needed');
    const claims = await this.google.verifyServiceToken(token, this.audience);
    // Any Google account can get a token for this audience.
    if (
      !this.account ||
      claims.email !== this.account ||
      claims.email_verified !== true
    ) {
      this.logger.warn('Authentication rejected: not the scheduler');
      throw new ForbiddenException('This account may not do this');
    }
    rememberSource('system');
    return true;
  }
}
