import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { PrismaService } from '../prisma/prisma.service.js';

export const SESSION_LIFETIME_MS = 30 * 24 * 60 * 60 * 1000;

const hash = (token: string) =>
  createHash('sha256').update(token).digest('hex');

export const sameEmail = (a: string, b: string) =>
  a.toLowerCase() === b.toLowerCase();

@Injectable()
export class SessionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /** Returns the token, which cannot be recovered later. */
  async create(userId: string): Promise<string> {
    const token = randomBytes(32).toString('base64url');
    await this.prisma.$transaction([
      this.prisma.session.deleteMany({
        where: { expiresAt: { lte: new Date() } },
      }),
      this.prisma.session.create({
        data: {
          userId,
          tokenHash: hash(token),
          expiresAt: new Date(Date.now() + SESSION_LIFETIME_MS),
        },
      }),
    ]);
    return token;
  }

  async find(token: string) {
    const session = await this.prisma.session.findUnique({
      where: { tokenHash: hash(token), expiresAt: { gt: new Date() } },
      include: { user: true },
    });
    // Changing OWNER_EMAIL must also lock out the previous owner's sessions.
    const owner = this.config.get('OWNER_EMAIL', { infer: true });
    return session && sameEmail(session.user.email, owner) ? session : null;
  }

  async revoke(id: string) {
    await this.prisma.session.deleteMany({ where: { id } });
  }
}
