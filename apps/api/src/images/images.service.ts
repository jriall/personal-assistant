import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventsService } from '../events/events.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Upload } from '../uploads/read-upload.js';
import { itemColumns, type UploadItem } from '../uploads/upload-item.js';
import { UploadQueue } from '../uploads/upload-queue.js';
import { UploadSteps, type Attempt } from '../uploads/upload-steps.js';
import { cleanImage, type CleanImage } from './clean-image.js';
import { imageCreatedEvent, imageDeletedEvent } from './image-events.js';
import { imageSelect, itemImages } from './image-rows.js';
import { ImageStorage } from './image-storage.js';
import type { Image, ImageLinks } from './image.dto.js';

const IMAGES_MAX = 20;
/** Long enough to load the images of an item that has just been opened. */
const LINK_LIFETIME = 10 * 60_000;

/** Every method is limited to one user's images. */
@Injectable()
export class ImagesService extends UploadSteps<CleanImage, Image> {
  protected readonly noun = 'image';
  /** Requests are stopped after 30 seconds, and removing can take several. */
  protected readonly cleanupBefore = 15_000;

  constructor(
    prisma: PrismaService,
    queue: UploadQueue,
    private readonly storage: ImageStorage,
    private readonly events: EventsService,
  ) {
    super(prisma, queue);
  }

  /** Links to every image of an item, oldest first. */
  async link(userId: string, item: UploadItem): Promise<ImageLinks> {
    await this.checkItem(this.prisma, userId, item);
    const images = await this.prisma.image.findMany({
      ...itemImages,
      where: { ...itemImages.where, ...itemColumns(item), userId },
      select: { id: true, fileKey: true },
    });
    const expiresAt = new Date(Date.now() + LINK_LIFETIME);
    const items = await Promise.all(
      images.map(async ({ id, fileKey }) => ({
        id,
        ...(await this.storage.link(fileKey, expiresAt)),
      })),
    );
    return { expiresAt, items };
  }

  async delete(userId: string, id: string): Promise<void> {
    // An image of a hidden occurrence is as hidden as the task.
    const where = {
      id,
      userId,
      OR: [{ taskId: null }, { task: { withdrawnAt: null } }],
    };
    await this.prisma.$transaction(async (db) => {
      // Deleting twice, such as on a retry, keeps the original time.
      const [deleted] = await db.image.updateManyAndReturn({
        where: { ...where, deletedAt: null },
        data: { deletedAt: new Date() },
      });
      if (deleted) {
        await this.events.record(db, userId, imageDeletedEvent(deleted));
      } else if (!(await db.image.findUnique({ where }))) {
        // Also used for another user's image, so as not to reveal that it exists.
        throw new NotFoundException('Image not found');
      }
    });
    await this.removeDeletedFiles(userId);
  }

  protected prepare({ content }: Upload) {
    return cleanImage(content);
  }

  protected saveFiles({ id, item, fileKey }: Attempt, files: CleanImage) {
    return this.storage.save(fileKey, files, {
      imageId: id,
      ...item,
      width: String(files.width),
      height: String(files.height),
    });
  }

  protected removeFiles(fileKey: string) {
    return this.storage.remove(fileKey);
  }

  protected async createRow(
    db: Prisma.TransactionClient,
    { userId, id, item, fileKey }: Attempt,
    { image: content, width, height }: CleanImage,
  ): Promise<Image> {
    const data = {
      id,
      userId,
      ...itemColumns(item),
      fileKey,
      width,
      height,
      sizeBytes: content.length,
    };
    const image = await db.image.create({ data });
    await this.events.record(db, userId, imageCreatedEvent(image));
    return { id, width, height };
  }

  protected async checkRoom(
    db: Prisma.TransactionClient,
    userId: string,
    item: UploadItem,
  ) {
    const count = await db.image.count({
      where: { ...itemColumns(item), userId, deletedAt: null },
    });
    if (count >= IMAGES_MAX) {
      throw new ConflictException(
        `An item can have up to ${IMAGES_MAX} images`,
      );
    }
  }

  protected async isUsed(db: Prisma.TransactionClient, id: string) {
    return (await db.image.findUnique({ where: { id } })) !== null;
  }

  protected findOnItem(
    db: Prisma.TransactionClient,
    userId: string,
    id: string,
    item: UploadItem,
  ): Promise<Image | null> {
    return db.image.findUnique({
      where: { id, userId, deletedAt: null, ...itemColumns(item) },
      select: imageSelect,
    });
  }

  protected findByFileKey(
    db: Prisma.TransactionClient,
    userId: string,
    fileKey: string,
  ): Promise<Image | null> {
    return db.image.findUnique({
      where: { fileKey, userId },
      select: imageSelect,
    });
  }

  protected findDeletedWithFiles(userId: string, limit: number) {
    return this.prisma.image.findMany({
      where: { userId, deletedAt: { not: null }, filesDeletedAt: null },
      orderBy: { deletedAt: 'desc' },
      take: limit,
      select: { id: true, fileKey: true },
    });
  }

  protected markFilesDeleted(userId: string, id: string) {
    return this.prisma.image.update({
      where: { id, userId },
      data: { filesDeletedAt: new Date() },
    });
  }
}
