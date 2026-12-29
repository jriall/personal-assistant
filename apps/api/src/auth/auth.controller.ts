import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Post,
  Query,
  Redirect,
  Req,
  Res,
  UnauthorizedException,
  UseFilters,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiExcludeEndpoint,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import type { Env } from '../config/env.js';
import { ApiError } from '../errors/api-error.js';
import { AuthCookies, toConnectionId } from './auth-cookies.js';
import type { CurrentSession as Session } from './auth.guard.js';
import { AuthService } from './auth.service.js';
import { CurrentSession } from './current-session.decorator.js';
import { describeBrowser } from './device-name.js';
import { GoogleService } from './google.service.js';
import { Public } from './public.decorator.js';
import { SignInRedirectFilter } from './sign-in-redirect.filter.js';
import { SessionService } from './session.service.js';
import { RequiredText } from '../validation/text.js';

class CurrentUser {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'email' })
  email: string;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'From Google. Null until a sign-in has given it',
  })
  name: string | null;
}

const ID_TOKEN_MAX = 5000;
const DEVICE_NAME_MAX = 100;

class GoogleSignIn {
  @ApiProperty({
    minLength: 1,
    maxLength: ID_TOKEN_MAX,
    description: "Issued by Google for the API's client ID. Works only once",
  })
  @RequiredText(ID_TOKEN_MAX)
  idToken: string;

  @ApiProperty({
    minLength: 1,
    maxLength: DEVICE_NAME_MAX,
    description: 'Helps the user recognise the session, such as a phone model',
  })
  @RequiredText(DEVICE_NAME_MAX)
  deviceName: string;
}

class NewSession {
  @ApiProperty({ description: 'Send as a bearer token. Cannot be shown again' })
  token: string;
}

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly google: GoogleService,
    private readonly sessions: SessionService,
    private readonly cookies: AuthCookies,
    private readonly config: ConfigService<Env, true>,
  ) {}

  // The two Google endpoints are visited by the browser, not called by clients.
  @Public()
  @Get('google')
  @Redirect()
  @Header('Cache-Control', 'no-store')
  @UseFilters(SignInRedirectFilter)
  @ApiExcludeEndpoint()
  async start(
    @Query('connect') connect: unknown,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { url, attempt } = await this.google.start();
    const connectionId = toConnectionId(connect);
    this.cookies.setSignIn(response, { ...attempt, connectionId });
    return { url };
  }

  @Public()
  @Get('google/callback')
  @Redirect()
  @Header('Cache-Control', 'no-store')
  @UseFilters(SignInRedirectFilter)
  @ApiExcludeEndpoint()
  async callback(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const attempt = this.cookies.getSignIn(request);
    this.cookies.clearSignIn(response);
    if (!attempt) throw new UnauthorizedException('Sign-in expired');
    const query = new URL(request.originalUrl, 'http://localhost').search;
    const device = describeBrowser(request.headers['user-agent']);
    this.cookies.setSession(
      response,
      await this.auth.signIn(query, attempt, device),
    );
    // The web app is served from the same origin.
    const publicUrl = this.config.get('PUBLIC_API_URL', { infer: true });
    const { connectionId } = attempt;
    const page = connectionId ? `/connect/${connectionId}` : '/';
    return { url: new URL(page, publicUrl).href };
  }

  // Public because this is how the Android app signs in.
  @Public()
  @Post('google/id-token')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Sign in with a Google ID token, without a browser',
  })
  @ApiCreatedResponse({ type: NewSession })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiUnauthorizedResponse({ type: ApiError })
  @ApiForbiddenResponse({
    type: ApiError,
    description: 'The Google account is not allowed to sign in',
  })
  @ApiServiceUnavailableResponse({ type: ApiError })
  async signInWithIdToken(
    @Body() { idToken, deviceName }: GoogleSignIn,
  ): Promise<NewSession> {
    return { token: await this.auth.signInWithIdToken(idToken, deviceName) };
  }

  @Get('me')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Get the signed-in user' })
  @ApiOkResponse({ type: CurrentUser })
  @ApiUnauthorizedResponse({ type: ApiError })
  me(@CurrentSession() { user }: Session): CurrentUser {
    return { id: user.id, email: user.email, name: user.name };
  }

  @Post('sign-out')
  @HttpCode(204)
  @ApiOperation({ summary: 'End the current session' })
  @ApiNoContentResponse()
  @ApiUnauthorizedResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  async signOut(
    @CurrentSession() session: Session,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.sessions.end(session, 'signed_out');
    this.cookies.clearSession(response);
  }
}
