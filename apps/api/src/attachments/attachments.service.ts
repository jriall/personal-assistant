import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { describeError } from '../errors/describe-error.js';
import { validateInput } from '../errors/validate-input.js';
import { EventsService } from '../events/events.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { isDuplicate } from '../prisma/is-duplicate.js';
import { itemExists, lockItem } from '../prisma/lock-item.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { waitForAll } from '../uploads/cloud-storage.js';
import type { Upload } from '../uploads/read-upload.js';
import { itemColumns, type UploadItem } from '../uploads/upload-item.js';
import { UploadQueue } from '../uploads/upload-queue.js';
import {
  attachmentCreatedEvent,
  attachmentDeletedEvent,
} from './attachment-events.js';
import { attachmentSelect } from './attachment-rows.js';
import { AttachmentStorage } from './attachment-storage.js';
import { findType, withEnding } from './attachment-types.js';
import {
  AttachmentDetails,
  type Attachment,
  type AttachmentLink,
} from './attachment.dto.js';

const ATTACHMENTS_MAX = 20;
/** How many deleted attachments to clean up in one request. */
const CLEANUP_MAX = 10;
/**
 * How long an upload can have taken and still remove old files before replying.
 * Uploads are stopped after 60 seconds, and removing can take 10.
 */
const CLEANUP_BEFORE = 40_000;
/** Long enough to download the largest file over a slow connection. */
const LINK_LIFETIME = 10 * 60_000;

/** Every method is limited to one user's attachments. */
@Injectable()
export class AttachmentsService {
  private readonly logger = new Logger(AttachmentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: AttachmentStorage,
    private readonly events: EventsService,
    private readonly queue: UploadQueue,
  ) {}

  /** Adds an attachment, or returns it if an earlier attempt did. */
  async add(
    userId: string,
    id: string,
    item: UploadItem,
    /** Only called once the file is allowed, as it takes time and memory. */
    readUpload: () => Promise<Upload>,
  ): Promise<Attachment> {
    const startedAt = Date.now();
    await this.checkItem(this.prisma, userId, item);
    const existing = await this.findExisting(this.prisma, userId, id, item);
    if (existing) return existing;
    await this.checkRoom(this.prisma, userId, item);

    const attachment = await this.queue.run(async () =>
      this.save(userId, id, item, await readUpload()),
    );
    // Otherwise it is left for next time, so that a slow upload still succeeds.
    if (Date.now() - startedAt < CLEANUP_BEFORE) {
      await this.removeDeletedFiles(userId);
    }
    return attachment;
  }

  /** A new link to one attachment, for opening it now. */
  async link(userId: string, id: string): Promise<AttachmentLink> {
    const attachment = await this.prisma.attachment.findUnique({
      where: { ...visible(userId, id), deletedAt: null },
      select: { fileKey: true },
    });
    if (!attachment) throw notFound();
    const expiresAt = new Date(Date.now() + LINK_LIFETIME);
    const url = await this.storage.link(attachment.fileKey, expiresAt);
    return { expiresAt, url };
  }

  async delete(userId: string, id: string): Promise<void> {
    const where = visible(userId, id);
    await this.prisma.$transaction(async (db) => {
      // Deleting twice, such as on a retry, keeps the original time.
      const [deleted] = await db.attachment.updateManyAndReturn({
        where: { ...where, deletedAt: null },
        data: { deletedAt: new Date() },
      });
      if (deleted) {
        await this.events.record(db, userId, attachmentDeletedEvent(deleted));
      } else if (!(await db.attachment.findUnique({ where }))) {
        throw notFound();
      }
    });
    await this.removeDeletedFiles(userId);
  }

  private async save(
    userId: string,
    id: string,
    item: UploadItem,
    { content, fields }: Upload,
  ): Promise<Attachment> {
    const details = await validateInput(AttachmentDetails, fields);
    const type = findType(content);
    if (!type) throw new BadRequestException('Only PDFs can be attached');
    const file = {
      // Macs send accents as separate characters, which searches would miss.
      name: withEnding(details.name.normalize('NFC'), type.ending),
      mimeType: type.mimeType,
    };
    const fileKey = randomUUID();
    try {
      await this.storage.save(fileKey, content, file, {
        attachmentId: id,
        ...item,
      });
      const { attachment, isNew } = await this.prisma.$transaction(
        async (db) => {
          // Makes uploads to the same item take turns from here.
          await lockItem(db, userId, item.itemType, item.itemId);
          await this.checkItem(db, userId, item);
          const existing = await this.findExisting(db, userId, id, item);
          if (existing) return { attachment: existing, isNew: false };
          await this.checkRoom(db, userId, item);
          const saved = await db.attachment.create({
            data: {
              id,
              userId,
              ...itemColumns(item),
              fileKey,
              ...file,
              sizeBytes: content.length,
            },
          });
          await this.events.record(db, userId, attachmentCreatedEvent(saved));
          const attachment = { id, ...file, sizeBytes: saved.sizeBytes };
          return { attachment, isNew: true };
        },
      );
      if (!isNew) await this.discard(userId, item, fileKey);
      return attachment;
    } catch (error) {
      const saved = await this.discard(userId, item, fileKey);
      if (saved) return saved;
      throw isDuplicate(error) ? idInUse() : error;
    }
  }

  /**
   * Removes the file of an attempt that did not save its row. If the connection
   * failed at the last moment, the row may have been saved after all: then this
   * keeps the file and returns the attachment. Never fails.
   */
  private async discard(
    userId: string,
    item: UploadItem,
    fileKey: string,
  ): Promise<Attachment | null> {
    try {
      const saved = await this.prisma.$transaction(async (db) => {
        // Waits for the attempt if the database is still saving its row, which
        // could not be seen yet.
        await lockItem(db, userId, item.itemType, item.itemId);
        return db.attachment.findUnique({
          where: { fileKey, userId },
          select: attachmentSelect,
        });
      });
      if (!saved) await this.storage.remove(fileKey);
      return saved;
    } catch (error) {
      this.logger.error(
        `An unused attachment file may be left: ${describeError(error)}`,
      );
      return null;
    }
  }

  /**
   * Removes the files of deleted attachments, including any left from an
   * earlier failure. Never fails, because they have already been deleted.
   */
  private async removeDeletedFiles(userId: string) {
    try {
      const attachments = await this.prisma.attachment.findMany({
        where: { userId, deletedAt: { not: null }, fileDeletedAt: null },
        // The newest first, so that one that always fails cannot block others.
        orderBy: { deletedAt: 'desc' },
        take: CLEANUP_MAX,
        select: { id: true, fileKey: true },
      });
      await waitForAll(
        attachments.map(({ id, fileKey }) =>
          this.removeFile(userId, id, fileKey),
        ),
      );
    } catch (error) {
      this.logger.error(
        `Could not remove deleted attachments' files: ${describeError(error)}`,
      );
    }
  }

  private async removeFile(userId: string, id: string, fileKey: string) {
    await this.storage.remove(fileKey);
    await this.prisma.attachment.update({
      where: { id, userId },
      data: { fileDeletedAt: new Date() },
    });
  }

  /** Finds what an earlier attempt saved, and refuses an ID used elsewhere. */
  private async findExisting(
    db: Prisma.TransactionClient,
    userId: string,
    id: string,
    item: UploadItem,
  ): Promise<Attachment | null> {
    // Looks at every user's, because IDs are shared. The message is the same
    // whoever it belongs to, so as not to reveal that.
    const isUsed = await db.attachment.findUnique({ where: { id } });
    if (!isUsed) return null;
    const attachment = await db.attachment.findUnique({
      where: { id, userId, deletedAt: null, ...itemColumns(item) },
      select: attachmentSelect,
    });
    if (!attachment) throw idInUse();
    return attachment;
  }

  private async checkItem(
    db: Prisma.TransactionClient,
    userId: string,
    { itemType, itemId }: UploadItem,
  ) {
    // Also used for another user's item, so as not to reveal that it exists.
    if (!(await itemExists(db, userId, itemType, itemId))) {
      throw new NotFoundException('Item not found');
    }
  }

  private async checkRoom(
    db: Prisma.TransactionClient,
    userId: string,
    item: UploadItem,
  ) {
    const count = await db.attachment.count({
      where: { ...itemColumns(item), userId, deletedAt: null },
    });
    if (count >= ATTACHMENTS_MAX) {
      throw new ConflictException(
        `An item can have up to ${ATTACHMENTS_MAX} attachments`,
      );
    }
  }
}

/** An attachment of a hidden occurrence is as hidden as the task. */
const visible = (userId: string, id: string) => ({
  id,
  userId,
  OR: [{ taskId: null }, { task: { withdrawnAt: null } }],
});

/** Also used for another user's, so as not to reveal that it exists. */
const notFound = () => new NotFoundException('Attachment not found');

const idInUse = () =>
  new ConflictException('This attachment ID is already used');
