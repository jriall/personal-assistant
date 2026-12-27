import {
  Catch,
  HttpException,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Response } from 'express';
import type { ApiError } from './api-error.js';
import { describeError } from './describe-error.js';
import { reportError } from './error-reports.js';
import { ValidationException } from './validation.js';

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  async catch(exception: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    const body = this.toBody(exception);
    if (!(exception instanceof HttpException)) await reportError(exception);
    if (response.headersSent) {
      response.end();
      return;
    }
    response.status(body.statusCode).json(body);
  }

  private toBody(exception: unknown): ApiError {
    if (exception instanceof ValidationException) {
      return {
        statusCode: exception.getStatus(),
        message: exception.message,
        fields: exception.fields,
      };
    }
    if (exception instanceof HttpException) {
      return {
        statusCode: exception.getStatus(),
        message: exception.message,
      };
    }
    // Unexpected errors may contain internal details, so only log them.
    this.logger.error(describeError(exception));
    return { statusCode: 500, message: 'Internal server error' };
  }
}
