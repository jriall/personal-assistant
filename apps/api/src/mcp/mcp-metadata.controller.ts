import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiExcludeController } from '@nestjs/swagger';
import { Public } from '../auth/public.decorator.js';
import type { Env } from '../config/env.js';
import { toAddresses } from '../oauth/oauth-provider.js';
import { PERMISSIONS } from '../oauth/permissions.js';

/** Tells apps how to connect to the MCP server. */
// Public because apps read it before they have a token.
@Public()
@ApiExcludeController()
@Controller('.well-known/oauth-protected-resource/mcp')
export class McpMetadataController {
  constructor(private readonly config: ConfigService<Env, true>) {}

  @Get()
  get() {
    const { mcp, issuer } = toAddresses(this.config);
    return {
      resource: mcp,
      authorization_servers: [issuer],
      scopes_supported: PERMISSIONS,
      bearer_methods_supported: ['header'],
    };
  }
}
