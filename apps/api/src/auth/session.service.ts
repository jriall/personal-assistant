import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { findPage, type Paging } from '../validation/paging.js';

/** Counted from when the session was last used. */
export const SESSION_LIFETIME_MS = 30 * 24 * 60 * 60 * 1000;

/** Sessions are extended at most this often, to avoid a write on every request. */
const EXTEND_AFTER_MS = 60 * 60 * 1000;

export const hash = (value: string) =>
  createHash('sha256').update(value).digest('hex');

export const sameEmail = (a: string, b: string) =>
  a.toLowerCase() === b.toLowerCase();

@Injectable()
export class SessionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /** Returns the token, which cannot be recovered later. */
  async create(userId: string, deviceName?: string): Promise<string> {
    const { token } = await this.start(userId, deviceName);
    return token;
  }

  /**
   * Creates a session for an app that has its own tokens, and returns its ID.
   * Nobody is given the session's token, so it cannot be used by itself.
   */
  async createForApp(userId: string, appName: string): Promise<string> {
    const { id } = await this.start(userId, appName);
    return id;
  }

  private async start(userId: string, deviceName?: string) {
    const token = randomBytes(32).toString('base64url');
    const [, { id }] = await this.prisma.$transaction([
      this.prisma.session.deleteMany({
        where: { expiresAt: { lte: new Date() } },
      }),
      this.prisma.session.create({
        data: {
          userId,
          deviceName,
          tokenHash: hash(token),
          expiresAt: new Date(Date.now() + SESSION_LIFETIME_MS),
        },
        select: { id: true },
      }),
    ]);
    return { id, token };
  }

  find(token: string) {
    return this.findWhere({ tokenHash: hash(token) });
  }

  /** Only for an app that has already proved that the session is its own. */
  findForApp(id: string) {
    return this.findWhere({ id });
  }

  private async findWhere(where: { tokenHash: string } | { id: string }) {
    const session = await this.prisma.session.findUnique({
      where: { ...where, expiresAt: { gt: new Date() } },
      include: { user: true },
    });
    // Changing OWNER_EMAIL must also lock out the previous owner's sessions.
    const owner = this.config.get('OWNER_EMAIL', { infer: true });
    return session && sameEmail(session.user.email, owner) ? session : null;
  }

  /** Returns whether the session was extended, rather than used very recently. */
  async extend({ id, lastUsedAt }: { id: string; lastUsedAt: Date }) {
    const now = Date.now();
    if (now - lastUsedAt.getTime() < EXTEND_AFTER_MS) return false;
    // The session may have been revoked since it was read.
    const { count } = await this.prisma.session.updateMany({
      where: { id },
      data: {
        lastUsedAt: new Date(now),
        expiresAt: new Date(now + SESSION_LIFETIME_MS),
      },
    });
    return count > 0;
  }

  /** The user's sessions that have not expired, most recently used first. */
  list(userId: string, paging: Paging) {
    const where = { userId, expiresAt: { gt: new Date() } };
    const sessions = this.prisma.session.findMany({
      where,
      // Never the token's hash.
      select: { id: true, deviceName: true, createdAt: true, lastUsedAt: true },
      orderBy: [{ lastUsedAt: 'desc' }, { id: 'desc' }],
      take: paging.limit,
      skip: paging.offset,
    });
    return findPage(paging, sessions, () =>
      this.prisma.session.count({ where }),
    );
  }

  /** Returns whether the user had such a session. */
  async revokeOwn(userId: string, id: string) {
    const { count } = await this.prisma.session.deleteMany({
      where: { id, userId },
    });
    return count > 0;
  }

  async revoke(id: string) {
    await this.prisma.session.deleteMany({ where: { id } });
  }
}
