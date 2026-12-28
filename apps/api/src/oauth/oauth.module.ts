import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { ConnectionsController } from './connections.controller.js';
import { ConnectionsService } from './connections.service.js';
import { APP_FETCH, OAUTH_PROVIDER } from './oauth-provider.js';
import { OAuthController } from './oauth.controller.js';

@Module({
  imports: [AuthModule],
  controllers: [OAuthController, ConnectionsController],
  providers: [
    ConnectionsService,
    OAUTH_PROVIDER,
    { provide: APP_FETCH, useValue: fetch },
  ],
  exports: [OAUTH_PROVIDER],
})
export class OAuthModule {}
