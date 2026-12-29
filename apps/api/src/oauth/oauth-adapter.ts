import type { Adapter, AdapterPayload } from 'oidc-provider';
import { errors } from 'oidc-provider';
import { hash, type SessionService } from '../auth/session.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { rememberSource } from '../request-context/request-context.js';

/** What belongs to a connection, whose ID is that of its session. */
const OF_CONNECTION = ['AuthorizationCode', 'AccessToken', 'RefreshToken'];

/** Keeps one kind of the OAuth library's records in the database. */
export class OAuthAdapter implements Adapter {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: SessionService,
    private readonly kind: string,
  ) {}

  private key(id: string) {
    return hash(`${this.kind}:${id}`);
  }

  async upsert(id: string, payload: AdapterPayload, expiresIn: number) {
    // The ID of a token is the token itself, so it must not be saved.
    const toSave = { ...payload, jti: undefined };
    const now = Date.now();
    const data = {
      // Removes what is undefined, which Prisma does not allow in JSON.
      payload: JSON.parse(JSON.stringify(toSave)) as Prisma.InputJsonObject,
      sessionId: this.sessionOf(id, payload),
      expiresAt: new Date(now + expiresIn * 1000),
    };
    const key = this.key(id);
    await this.prisma.$transaction([
      // Anyone can start connecting, so do not let abandoned attempts pile up.
      this.prisma.oAuthRecord.deleteMany({
        where: { expiresAt: { lte: new Date(now) } },
      }),
      this.prisma.oAuthRecord.upsert({
        where: { key },
        create: { key, ...data },
        update: data,
      }),
    ]);
  }

  private sessionOf(id: string, { grantId }: AdapterPayload) {
    if (this.kind === 'Grant') return id;
    return OF_CONNECTION.includes(this.kind) ? grantId : undefined;
  }

  async find(id: string): Promise<AdapterPayload | undefined> {
    const current = { expiresAt: { gt: new Date() } };
    const record = await this.prisma.oAuthRecord.findUnique({
      where: {
        key: this.key(id),
        ...current,
        // A connection ends when its session has not been used for too long.
        OR: [{ sessionId: null }, { session: current }],
      },
    });
    if (!record) return undefined;
    return {
      ...(record.payload as AdapterPayload),
      jti: id,
      consumed: record.consumedAt
        ? Math.floor(record.consumedAt.getTime() / 1000)
        : undefined,
    };
  }

  /** Returns whether this was the first use, even of several at once. */
  async claim(id: string): Promise<boolean> {
    const { count } = await this.prisma.oAuthRecord.updateMany({
      where: { key: this.key(id), consumedAt: null },
      data: { consumedAt: new Date() },
    });
    return count > 0;
  }

  async consume(id: string) {
    if (!(await this.claim(id))) throw new errors.InvalidGrant('already used');
  }

  async destroy(id: string) {
    await this.prisma.oAuthRecord.deleteMany({ where: { key: this.key(id) } });
  }

  /** Ends the whole connection, which deletes all of its records. */
  async revokeByGrantId(grantId: string) {
    // Only for a request with one of the connection's own codes or tokens. The
    // library calls this for each kind, and only the first ends the session.
    rememberSource('claude');
    await this.sessions.end({ id: grantId }, 'revoked');
  }

  /**
   * Finds the library's own session, which it keeps for a few minutes after
   * each approval. The result has no ID, because only its hash is saved.
   */
  async findByUid(uid: string): Promise<AdapterPayload | undefined> {
    const record = await this.prisma.oAuthRecord.findFirst({
      where: {
        AND: [
          { payload: { path: ['kind'], equals: this.kind } },
          { payload: { path: ['uid'], equals: uid } },
        ],
        expiresAt: { gt: new Date() },
      },
    });
    return record ? (record.payload as AdapterPayload) : undefined;
  }

  // Only for a feature that is turned off.
  findByUserCode(): Promise<undefined> {
    throw new Error('Not supported');
  }
}
