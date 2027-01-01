import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { validateInput } from '../errors/validate-input.js';
import { EventsService } from '../events/events.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Upload } from '../uploads/read-upload.js';
import { itemColumns, type UploadItem } from '../uploads/upload-item.js';
import { UploadQueue } from '../uploads/upload-queue.js';
import { UploadSteps, type Attempt } from '../uploads/upload-steps.js';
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
/** Long enough to download the largest file over a slow connection. */
const LINK_LIFETIME = 10 * 60_000;

/** A file of an allowed type, with the name that it will have. */
type CheckedFile = { content: Buffer; name: string; mimeType: string };

/** Every method is limited to one user's attachments. */
@Injectable()
export class AttachmentsService extends UploadSteps<CheckedFile, Attachment> {
  protected readonly noun = 'attachment';
  /** Uploads are stopped after 60 seconds, and removing can take 10. */
  protected readonly cleanupBefore = 40_000;

  constructor(
    prisma: PrismaService,
    queue: UploadQueue,
    private readonly storage: AttachmentStorage,
    private readonly events: EventsService,
  ) {
    super(prisma, queue);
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

  protected async prepare({ content, fields }: Upload): Promise<CheckedFile> {
    const details = await validateInput(AttachmentDetails, fields);
    const type = findType(content);
    if (!type) throw new BadRequestException('Only PDFs can be attached');
    return {
      content,
      // Macs send accents as separate characters, which searches would miss.
      name: withEnding(details.name.normalize('NFC'), type.ending),
      mimeType: type.mimeType,
    };
  }

  protected saveFiles(
    { id, item, fileKey }: Attempt,
    { content, ...file }: CheckedFile,
  ) {
    return this.storage.save(fileKey, content, file, {
      attachmentId: id,
      ...item,
    });
  }

  protected removeFiles(fileKey: string) {
    return this.storage.remove(fileKey);
  }

  protected async createRow(
    db: Prisma.TransactionClient,
    { userId, id, item, fileKey }: Attempt,
    { content, ...file }: CheckedFile,
  ): Promise<Attachment> {
    const sizeBytes = content.length;
    const attachment = await db.attachment.create({
      data: { id, userId, ...itemColumns(item), fileKey, ...file, sizeBytes },
    });
    await this.events.record(db, userId, attachmentCreatedEvent(attachment));
    return { id, ...file, sizeBytes };
  }

  protected async checkRoom(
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

  protected async isUsed(db: Prisma.TransactionClient, id: string) {
    return (await db.attachment.findUnique({ where: { id } })) !== null;
  }

  protected findOnItem(
    db: Prisma.TransactionClient,
    userId: string,
    id: string,
    item: UploadItem,
  ): Promise<Attachment | null> {
    return db.attachment.findUnique({
      where: { id, userId, deletedAt: null, ...itemColumns(item) },
      select: attachmentSelect,
    });
  }

  protected findByFileKey(
    db: Prisma.TransactionClient,
    userId: string,
    fileKey: string,
  ): Promise<Attachment | null> {
    return db.attachment.findUnique({
      where: { fileKey, userId },
      select: attachmentSelect,
    });
  }

  protected findDeletedWithFiles(userId: string, limit: number) {
    return this.prisma.attachment.findMany({
      where: { userId, deletedAt: { not: null }, fileDeletedAt: null },
      orderBy: { deletedAt: 'desc' },
      take: limit,
      select: { id: true, fileKey: true },
    });
  }

  protected markFilesDeleted(userId: string, id: string) {
    return this.prisma.attachment.update({
      where: { id, userId },
      data: { fileDeletedAt: new Date() },
    });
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
