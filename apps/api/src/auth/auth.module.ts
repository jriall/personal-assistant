import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthCookies } from './auth-cookies.js';
import { AuthController } from './auth.controller.js';
import { AuthGuard } from './auth.guard.js';
import { AuthService } from './auth.service.js';
import { GOOGLE_ISSUER, GoogleService } from './google.service.js';
import { SessionService } from './session.service.js';
import { SessionsController } from './sessions.controller.js';

@Module({
  controllers: [AuthController, SessionsController],
  providers: [
    AuthCookies,
    AuthService,
    GoogleService,
    SessionService,
    { provide: GOOGLE_ISSUER, useValue: 'https://accounts.google.com' },
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
  exports: [GoogleService, SessionService],
})
export class AuthModule {}
