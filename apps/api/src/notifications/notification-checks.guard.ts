import {
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { GoogleService } from '../auth/google.service.js';
import type { Env } from '../config/env.js';
import { rememberSource } from '../request-context/request-context.js';

/**
 * Only accepts a token that Google signed for Cloud Scheduler's own service
 * account, and for this endpoint. Anyone can reach the API's address, so
 * nothing else protects it.
 */
@Injectable()
export class NotificationChecksGuard implements CanActivate {
  private readonly logger = new Logger(NotificationChecksGuard.name);
  private readonly account: string | undefined;
  private readonly audience: string;

  constructor(
    private readonly google: GoogleService,
    config: ConfigService<Env, true>,
  ) {
    this.account = config.get('NOTIFICATION_CHECKS_ACCOUNT', { infer: true });
    // Not the address that Cloud Scheduler calls, which the API does not know.
    // infra/notifications.tf sets the same value.
    this.audience = `${config.get('PUBLIC_API_URL', { infer: true })}/notification-checks`;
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
