import { Injectable, NotFoundException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { errors, Provider, type InteractionResults } from 'oidc-provider';
import { ConfigService } from '@nestjs/config';
import { SessionService } from '../auth/session.service.js';
import type { Env } from '../config/env.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { OAuthAdapter } from './oauth-adapter.js';
import { APPS, toAddresses } from './oauth-provider.js';
import { toPermissions } from './permissions.js';

/** An attempt to connect, and the browser that is making it. */
export type Attempt = { id: string; request: Request; response: Response };

/** Lets the owner approve or refuse an app that wants to connect. */
@Injectable()
export class ConnectionsService {
  private readonly mcp: string;
  private readonly attempts: OAuthAdapter;

  constructor(
    private readonly provider: Provider,
    private readonly sessions: SessionService,
    prisma: PrismaService,
    config: ConfigService<Env, true>,
  ) {
    this.attempts = new OAuthAdapter(prisma, sessions, 'Interaction');
    this.mcp = toAddresses(config).mcp;
  }

  async get(attempt: Attempt) {
    const { clientId, app, permissions } = await this.find(attempt);
    return { clientId, app, permissions };
  }

  /** Returns where to send the browser next. */
  async approve(attempt: Attempt, userId: string): Promise<string> {
    const { clientId, app, permissions } = await this.claim(attempt);
    // Shown with the owner's other devices, and signing it out ends the
    // connection, because everything the app is given belongs to this session.
    const sessionId = await this.sessions.createForApp(userId, app);
    const grant = new this.provider.Grant({ accountId: userId, clientId });
    grant.jti = sessionId;
    grant.addOIDCScope('offline_access');
    grant.addResourceScope(this.mcp, permissions.join(' '));
    await grant.save();
    return this.finish(attempt, {
      login: { accountId: userId, remember: false },
      consent: { grantId: sessionId },
    });
  }

  /** Returns where to send the browser next. */
  async cancel(attempt: Attempt): Promise<string> {
    await this.claim(attempt);
    return this.finish(attempt, { error: 'access_denied' });
  }

  private async find({ id, request, response }: Attempt) {
    // Found by a cookie, so it is an attempt that this browser started.
    const { uid, params, result } = await this.provider
      .interactionDetails(request, response)
      .catch((error: unknown) => {
        if (error instanceof errors.SessionNotFound) throw notFound();
        throw error;
      });
    const clientId = String(params.client_id);
    const app = APPS.get(clientId);
    // The browser may since have started another, or already answered.
    if (uid !== id || result || !app) throw notFound();
    return { clientId, app, permissions: toPermissions(params.scope) };
  }

  /** Only succeeds once, so that answering twice cannot connect twice. */
  private async claim(attempt: Attempt) {
    const found = await this.find(attempt);
    if (!(await this.attempts.claim(attempt.id))) throw notFound();
    return found;
  }

  private finish(
    { request, response }: Attempt,
    result: InteractionResults,
  ): Promise<string> {
    return this.provider.interactionResult(request, response, result, {
      mergeWithLastSubmission: false,
    });
  }
}

const notFound = () =>
  new NotFoundException('This attempt to connect has expired');
