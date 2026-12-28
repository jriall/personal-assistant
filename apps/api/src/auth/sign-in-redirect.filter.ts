import {
  Catch,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import type { Env } from '../config/env.js';
import { describeError } from '../errors/describe-error.js';
import { reportError } from '../errors/error-reports.js';

/**
 * The browser visits the Google endpoints directly, so failures go back to the
 * web app's sign-in page instead of showing an API error.
 */
@Catch()
@Injectable()
export class SignInRedirectFilter implements ExceptionFilter {
  private readonly logger = new Logger(SignInRedirectFilter.name);

  constructor(private readonly config: ConfigService<Env, true>) {}

  async catch(exception: unknown, host: ArgumentsHost) {
    await reportError(exception);
    const publicUrl = this.config.get('PUBLIC_API_URL', { infer: true });
    const url = new URL('/sign-in', publicUrl);
    url.searchParams.set('error', this.toCode(exception));
    host
      .switchToHttp()
      .getResponse<Response>()
      .setHeader('Cache-Control', 'no-store')
      .redirect(url.href);
  }

  private toCode(exception: unknown) {
    if (exception instanceof ForbiddenException) return 'not-allowed';
    if (
      exception instanceof HttpException &&
      exception.getStatus() < HttpStatus.INTERNAL_SERVER_ERROR
    ) {
      return 'failed';
    }
    if (!(exception instanceof HttpException)) {
      this.logger.error(describeError(exception));
    }
    return 'unavailable';
  }
}
