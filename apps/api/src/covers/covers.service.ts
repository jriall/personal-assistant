import { Injectable, NotFoundException } from '@nestjs/common';
import { EventsService } from '../events/events.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { cleanImage, type CleanImage } from '../images/clean-image.js';
import { ImageStorage } from '../images/image-storage.js';
import { lockItem } from '../prisma/lock-item.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Upload } from '../uploads/read-upload.js';
import { UploadQueue } from '../uploads/upload-queue.js';
import { UploadSteps, type Attempt } from '../uploads/upload-steps.js';
import {
  coverCreatedEvent,
  coverDeletedEvent,
  coverUpdatedEvent,
} from './cover-events.js';
import { coverSelect } from './cover-rows.js';
import type {
  Cover,
  CoverItem,
  CoverLink,
  SmallCoverLinks,
  UpdateCover,
} from './cover.dto.js';

/**
 * Much longer than an image's thumbnail, because a cover fills the width of a
 * phone, which shows this copy.
 */
const SMALL_SIDE = 1280;
/** A book's is only part of the width, and lists load many at once. */
const BOOK_SMALL_SIDE = 720;
/** Long enough to load the cover of an item that has just been opened. */
const LINK_LIFETIME = 10 * 60_000;

/** Every method is limited to one user's covers. */
@Injectable()
export class CoversService extends UploadSteps<CleanImage, Cover, CoverItem> {
  protected readonly noun = 'cover';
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

  async link(userId: string, id: string): Promise<CoverLink> {
    const cover = await this.prisma.cover.findUnique({
      where: { id, userId, deletedAt: null },
      select: { fileKey: true },
    });
    if (!cover) throw notFound();
    const expiresAt = new Date(Date.now() + LINK_LIFETIME);
    return {
      expiresAt,
      ...(await this.storage.link(cover.fileKey, expiresAt)),
    };
  }

  /** Links to the smaller copies. Leaves out any that the user does not have. */
  async linkMany(userId: string, ids: string[]): Promise<SmallCoverLinks> {
    const covers = await this.prisma.cover.findMany({
      where: { id: { in: ids }, userId, deletedAt: null },
      select: { id: true, fileKey: true },
    });
    const expiresAt = new Date(Date.now() + LINK_LIFETIME);
    const items = await Promise.all(
      covers.map(async ({ id, fileKey }) => ({
        id,
        thumbnailUrl: await this.storage.linkThumbnail(fileKey, expiresAt),
      })),
    );
    return { expiresAt, items };
  }

  update(
    userId: string,
    id: string,
    { position }: UpdateCover,
  ): Promise<Cover> {
    return this.prisma.$transaction(async (db) => {
      const before = await this.lock(db, userId, id);
      if (before.position !== position) {
        const after = await db.cover.update({
          where: { id, userId },
          data: { position },
        });
        await this.events.record(db, userId, coverUpdatedEvent(before, after));
      }
      const { width, height } = before;
      return { id, width, height, position };
    });
  }

  async delete(userId: string, id: string): Promise<void> {
    const where = { id, userId };
    await this.prisma.$transaction(async (db) => {
      const isDeleted = await this.markDeleted(db, userId, { id });
      // Deleting twice, such as on a retry, keeps the original time.
      if (!isDeleted && !(await db.cover.findUnique({ where }))) {
        throw notFound();
      }
    });
    await this.removeDeletedFiles(userId);
  }

  protected prepare({ content }: Upload, { itemType }: CoverItem) {
    return cleanImage(
      content,
      itemType === 'book' ? BOOK_SMALL_SIDE : SMALL_SIDE,
    );
  }

  protected saveFiles(
    { id, item, fileKey }: Attempt<CoverItem>,
    files: CleanImage,
  ) {
    return this.storage.save(fileKey, files, {
      coverId: id,
      ...item,
      width: String(files.width),
      height: String(files.height),
    });
  }

  protected removeFiles(fileKey: string) {
    return this.storage.remove(fileKey);
  }

  /** Replaces any other cover that the item has. */
  protected async createRow(
    db: Prisma.TransactionClient,
    { userId, id, item, fileKey }: Attempt<CoverItem>,
    { image, width, height }: CleanImage,
  ): Promise<Cover> {
    await this.markDeleted(db, userId, coverColumns(item));
    const cover = await db.cover.create({
      data: {
        id,
        userId,
        ...coverColumns(item),
        fileKey,
        width,
        height,
        sizeBytes: image.length,
      },
    });
    await this.events.record(db, userId, coverCreatedEvent(cover));
    return { id, width, height, position: cover.position };
  }

  /** There always is, because a new cover replaces the old one. */
  protected async checkRoom() {}

  protected async isUsed(db: Prisma.TransactionClient, id: string) {
    return (await db.cover.findUnique({ where: { id } })) !== null;
  }

  protected findOnItem(
    db: Prisma.TransactionClient,
    userId: string,
    id: string,
    item: CoverItem,
  ): Promise<Cover | null> {
    return db.cover.findUnique({
      where: { id, userId, deletedAt: null, ...coverColumns(item) },
      select: coverSelect,
    });
  }

  protected findByFileKey(
    db: Prisma.TransactionClient,
    userId: string,
    fileKey: string,
  ): Promise<Cover | null> {
    return db.cover.findUnique({
      where: { fileKey, userId },
      select: coverSelect,
    });
  }

  protected findDeletedWithFiles(userId: string, limit: number) {
    return this.prisma.cover.findMany({
      where: { userId, deletedAt: { not: null }, filesDeletedAt: null },
      orderBy: { deletedAt: 'desc' },
      take: limit,
      select: { id: true, fileKey: true },
    });
  }

  protected markFilesDeleted(userId: string, id: string) {
    return this.prisma.cover.update({
      where: { id, userId },
      data: { filesDeletedAt: new Date() },
    });
  }

  /** Returns whether there was one to delete. */
  private async markDeleted(
    db: Prisma.TransactionClient,
    userId: string,
    which: { id: string } | ReturnType<typeof coverColumns>,
  ) {
    const [deleted] = await db.cover.updateManyAndReturn({
      where: { ...which, userId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    if (deleted) {
      await this.events.record(db, userId, coverDeletedEvent(deleted));
    }
    return Boolean(deleted);
  }

  /**
   * Makes changes to the cover of an item take turns, by locking the item, and
   * returns the cover.
   */
  private async lock(db: Prisma.TransactionClient, userId: string, id: string) {
    const find = () =>
      db.cover.findUnique({ where: { id, userId, deletedAt: null } });
    const cover = await find();
    if (!cover) throw notFound();
    const { projectId, areaId, bookId, noteId } = cover;
    if (projectId) await lockItem(db, userId, 'project', projectId);
    if (areaId) await lockItem(db, userId, 'area', areaId);
    if (bookId) await lockItem(db, userId, 'book', bookId);
    if (noteId) await lockItem(db, userId, 'note', noteId);
    // It may have been moved, replaced or removed while waiting.
    const current = await find();
    if (!current) throw notFound();
    return current;
  }
}

/** The columns that say which item a cover belongs to. */
const coverColumns = ({ itemType, itemId }: CoverItem) => ({
  projectId: itemType === 'project' ? itemId : null,
  areaId: itemType === 'area' ? itemId : null,
  bookId: itemType === 'book' ? itemId : null,
  noteId: itemType === 'note' ? itemId : null,
});

/** Also used for another user's, so as not to reveal that it exists. */
const notFound = () => new NotFoundException('Cover not found');
