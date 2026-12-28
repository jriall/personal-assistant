import { All, Controller, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { Provider } from 'oidc-provider';
import { Public } from '../auth/public.decorator.js';
import type { Env } from '../config/env.js';
import { toAddresses } from './oauth-provider.js';

/**
 * Passes requests to the OAuth library. Not in the OpenAPI spec, because apps
 * learn the addresses from the library.
 */
// Public because this is how Claude gets its tokens.
@Public()
@ApiExcludeController()
@Controller('oauth')
export class OAuthController {
  private readonly issuer: URL;
  private readonly handler: ReturnType<Provider['callback']>;

  constructor(provider: Provider, config: ConfigService<Env, true>) {
    this.issuer = new URL(toAddresses(config).issuer);
    this.handler = provider.callback();
  }

  @All('*path')
  async handle(@Req() request: Request, @Res() response: Response) {
    // The library works out its own addresses from the request, which reached
    // the API at a different one. Never trust the sender's headers for this.
    const { host, protocol, pathname } = this.issuer;
    request.headers['x-forwarded-host'] = host;
    request.headers['x-forwarded-proto'] = protocol.replace(':', '');
    request.url = request.url.slice('/oauth'.length);
    request.originalUrl = `${pathname}${request.url}`;
    await this.handler(request, response);
  }
}
