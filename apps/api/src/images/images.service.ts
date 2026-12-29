import { randomUUID } from 'node:crypto';
import {
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { describeError } from '../errors/describe-error.js';
import { EventsService } from '../events/events.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { itemExists, lockItem } from '../prisma/lock-item.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { cleanImage } from './clean-image.js';
import { imageCreatedEvent, imageDeletedEvent } from './image-events.js';
import { imageSelect, itemColumns, itemImages } from './image-rows.js';
import { ImageStorage, waitForAll } from './image-storage.js';
import type { Image, ImageItem, ImageLinks } from './image.dto.js';

const IMAGES_MAX = 20;
/** How many deleted images to clean up in one request. */
const CLEANUP_MAX = 10;
/**
 * How long an upload can have taken and still remove old files before replying.
 * Requests are stopped after 30 seconds, and removing can take several.
 */
const CLEANUP_BEFORE = 15_000;
/** Long enough to load the images of an item that has just been opened. */
const LINK_LIFETIME = 10 * 60_000;

/** Every method is limited to one user's images. */
@Injectable()
export class ImagesService {
  private readonly logger = new Logger(ImagesService.name);
  /** Only about this process, whose memory it protects. */
  private isBusy = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: ImageStorage,
    private readonly events: EventsService,
  ) {}

  /** Adds an image, or returns it if an earlier attempt did. */
  async add(
    userId: string,
    id: string,
    item: ImageItem,
    /** Only called once the image is allowed, as it takes time and memory. */
    readUpload: () => Promise<Buffer>,
  ): Promise<Image> {
    const startedAt = Date.now();
    await this.checkItem(this.prisma, userId, item);
    const existing = await this.findExisting(this.prisma, userId, id, item);
    if (existing) return existing;
    await this.checkRoom(this.prisma, userId, item);

    if (this.isBusy) {
      throw new HttpException(
        'Another image is being added. Try again in a moment',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    this.isBusy = true;
    let image: Image;
    try {
      image = await this.save(userId, id, item, await readUpload());
    } finally {
      this.isBusy = false;
    }
    // Otherwise it is left for next time, so that a slow upload still succeeds.
    if (Date.now() - startedAt < CLEANUP_BEFORE) {
      await this.removeDeletedFiles(userId);
    }
    return image;
  }

  /** Links to every image of an item, oldest first. */
  async link(userId: string, item: ImageItem): Promise<ImageLinks> {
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

  private async save(
    userId: string,
    id: string,
    item: ImageItem,
    upload: Buffer,
  ): Promise<Image> {
    const files = await cleanImage(upload);
    const { width, height } = files;
    const fileKey = randomUUID();
    try {
      await this.storage.save(fileKey, files, {
        imageId: id,
        ...item,
        width: String(width),
        height: String(height),
      });
      const { image, isNew } = await this.prisma.$transaction(async (db) => {
        // Makes uploads to the same item take turns from here.
        await lockItem(db, userId, item.itemType, item.itemId);
        await this.checkItem(db, userId, item);
        const existing = await this.findExisting(db, userId, id, item);
        if (existing) return { image: existing, isNew: false };
        await this.checkRoom(db, userId, item);
        const data = {
          id,
          userId,
          ...itemColumns(item),
          fileKey,
          width,
          height,
          sizeBytes: files.image.length,
        };
        const image = await db.image.create({ data });
        await this.events.record(db, userId, imageCreatedEvent(image));
        return { image: { id, width, height }, isNew: true };
      });
      if (!isNew) await this.discard(userId, item, fileKey);
      return image;
    } catch (error) {
      const saved = await this.discard(userId, item, fileKey);
      if (saved) return saved;
      throw isDuplicate(error) ? idInUse() : error;
    }
  }

  /**
   * Removes the files of an attempt that did not save its row. If the
   * connection failed at the last moment, the row may have been saved after
   * all: then this keeps the files and returns the image. Never fails.
   */
  private async discard(
    userId: string,
    item: ImageItem,
    fileKey: string,
  ): Promise<Image | null> {
    try {
      const saved = await this.prisma.$transaction(async (db) => {
        // Waits for the attempt if the database is still saving its row, which
        // could not be seen yet.
        await lockItem(db, userId, item.itemType, item.itemId);
        return db.image.findUnique({
          where: { fileKey, userId },
          select: imageSelect,
        });
      });
      if (!saved) await this.storage.remove(fileKey);
      return saved;
    } catch (error) {
      this.logger.error(
        `Unused image files may be left: ${describeError(error)}`,
      );
      return null;
    }
  }

  /**
   * Removes the files of deleted images, including any left from an earlier
   * failure. Never fails, because the images have already been deleted.
   */
  private async removeDeletedFiles(userId: string) {
    try {
      const images = await this.prisma.image.findMany({
        where: { userId, deletedAt: { not: null }, filesDeletedAt: null },
        // The newest first, so that one that always fails cannot block others.
        orderBy: { deletedAt: 'desc' },
        take: CLEANUP_MAX,
        select: { id: true, fileKey: true },
      });
      await waitForAll(
        images.map(({ id, fileKey }) => this.removeFiles(userId, id, fileKey)),
      );
    } catch (error) {
      this.logger.error(
        `Could not remove deleted images' files: ${describeError(error)}`,
      );
    }
  }

  private async removeFiles(userId: string, id: string, fileKey: string) {
    await this.storage.remove(fileKey);
    await this.prisma.image.update({
      where: { id, userId },
      data: { filesDeletedAt: new Date() },
    });
  }

  /** Finds what an earlier attempt saved, and refuses an ID used elsewhere. */
  private async findExisting(
    db: Prisma.TransactionClient,
    userId: string,
    id: string,
    item: ImageItem,
  ): Promise<Image | null> {
    // Looks at every user's, because IDs are shared. The message is the same
    // whoever it belongs to, so as not to reveal that.
    const isUsed = await db.image.findUnique({ where: { id } });
    if (!isUsed) return null;
    const image = await db.image.findUnique({
      where: { id, userId, deletedAt: null, ...itemColumns(item) },
      select: imageSelect,
    });
    if (!image) throw idInUse();
    return image;
  }

  private async checkItem(
    db: Prisma.TransactionClient,
    userId: string,
    { itemType, itemId }: ImageItem,
  ) {
    // Also used for another user's item, so as not to reveal that it exists.
    if (!(await itemExists(db, userId, itemType, itemId))) {
      throw new NotFoundException('Item not found');
    }
  }

  private async checkRoom(
    db: Prisma.TransactionClient,
    userId: string,
    item: ImageItem,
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
}

const idInUse = () => new ConflictException('This image ID is already used');

const isDuplicate = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2002';
