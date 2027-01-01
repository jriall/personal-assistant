import { randomUUID } from 'node:crypto';
import { ConflictException, Logger, NotFoundException } from '@nestjs/common';
import { describeError } from '../errors/describe-error.js';
import type { Prisma } from '../generated/prisma/client.js';
import { isDuplicate } from '../prisma/is-duplicate.js';
import { itemExists, lockItem } from '../prisma/lock-item.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { waitForAll } from './cloud-storage.js';
import type { Upload } from './read-upload.js';
import type { UploadItem } from './upload-item.js';
import type { UploadQueue } from './upload-queue.js';

/** How many deleted uploads to clean up in one request. */
const CLEANUP_MAX = 10;

/** One attempt to add an upload to an item. */
export type Attempt<Item extends UploadItem = UploadItem> = {
  userId: string;
  id: string;
  item: Item;
  /**
   * Where its files are. New for each attempt, so that cleaning up after one
   * cannot remove the files of another.
   */
  fileKey: string;
};

/**
 * The steps that are the same for everything that can be uploaded to an item:
 * trying again safely, tidying up after a failure, and removing old files. Each
 * kind says what is different about it.
 *
 * `Ready` is an upload that has been checked and can be saved. `Saved` is what
 * the API returns about it. `Item` is what it can be added to, for a kind that
 * only some items can have.
 */
export abstract class UploadSteps<
  Ready,
  Saved,
  Item extends UploadItem = UploadItem,
> {
  private readonly logger = new Logger(this.constructor.name);

  /** What it is called in messages, such as "image". */
  protected abstract readonly noun: string;
  /**
   * How long an upload can have taken, in milliseconds, and still remove old
   * files before replying. Must leave time to do so before the request is ended.
   */
  protected abstract readonly cleanupBefore: number;

  constructor(
    protected readonly prisma: PrismaService,
    private readonly queue: UploadQueue,
  ) {}

  /** Checks the file, and makes what will be saved. */
  protected abstract prepare(upload: Upload, item: Item): Promise<Ready>;

  protected abstract saveFiles(
    attempt: Attempt<Item>,
    ready: Ready,
  ): Promise<void>;

  /** Succeeds if the files have already gone. */
  protected abstract removeFiles(fileKey: string): Promise<unknown>;

  /** Creates the row, and records that in the same transaction. */
  protected abstract createRow(
    db: Prisma.TransactionClient,
    attempt: Attempt<Item>,
    ready: Ready,
  ): Promise<Saved>;

  /** Fails if the item cannot have another. */
  protected abstract checkRoom(
    db: Prisma.TransactionClient,
    userId: string,
    item: Item,
  ): Promise<void>;

  /** Whether any user has this ID, even for one that was deleted. */
  protected abstract isUsed(
    db: Prisma.TransactionClient,
    id: string,
  ): Promise<boolean>;

  /** Finds one that is on this item and not deleted. */
  protected abstract findOnItem(
    db: Prisma.TransactionClient,
    userId: string,
    id: string,
    item: Item,
  ): Promise<Saved | null>;

  protected abstract findByFileKey(
    db: Prisma.TransactionClient,
    userId: string,
    fileKey: string,
  ): Promise<Saved | null>;

  /**
   * Finds deleted ones that still have files. Gives the newest first, so that
   * one that always fails cannot block others.
   */
  protected abstract findDeletedWithFiles(
    userId: string,
    limit: number,
  ): Promise<{ id: string; fileKey: string }[]>;

  protected abstract markFilesDeleted(
    userId: string,
    id: string,
  ): Promise<unknown>;

  /** Adds an upload to an item, or returns it if an earlier attempt did. */
  async add(
    userId: string,
    id: string,
    item: Item,
    /** Only called once the file is allowed, as it takes time and memory. */
    readUpload: () => Promise<Upload>,
  ): Promise<Saved> {
    const startedAt = Date.now();
    await this.checkItem(this.prisma, userId, item);
    const existing = await this.findExisting(this.prisma, userId, id, item);
    if (existing) return existing;
    await this.checkRoom(this.prisma, userId, item);

    const saved = await this.queue.run(async () =>
      this.save(userId, id, item, await readUpload()),
    );
    // Otherwise it is left for next time, so that a slow upload still succeeds.
    if (Date.now() - startedAt < this.cleanupBefore) {
      await this.removeDeletedFiles(userId);
    }
    return saved;
  }

  protected async checkItem(
    db: Prisma.TransactionClient,
    userId: string,
    { itemType, itemId }: UploadItem,
  ) {
    // Also used for another user's item, so as not to reveal that it exists.
    if (!(await itemExists(db, userId, itemType, itemId))) {
      throw new NotFoundException('Item not found');
    }
  }

  /**
   * Removes the files of deleted uploads, including any left from an earlier
   * failure. Never fails, because the uploads have already been deleted.
   */
  protected async removeDeletedFiles(userId: string) {
    try {
      const deleted = await this.findDeletedWithFiles(userId, CLEANUP_MAX);
      await waitForAll(
        deleted.map(async ({ id, fileKey }) => {
          await this.removeFiles(fileKey);
          await this.markFilesDeleted(userId, id);
        }),
      );
    } catch (error) {
      this.logger.error(
        `Could not remove deleted ${this.noun}s' files: ${describeError(error)}`,
      );
    }
  }

  private async save(
    userId: string,
    id: string,
    item: Item,
    upload: Upload,
  ): Promise<Saved> {
    const ready = await this.prepare(upload, item);
    const attempt = { userId, id, item, fileKey: randomUUID() };
    try {
      await this.saveFiles(attempt, ready);
      const { saved, isNew } = await this.prisma.$transaction(async (db) => {
        // Makes uploads to the same item take turns from here.
        await lockItem(db, userId, item.itemType, item.itemId);
        await this.checkItem(db, userId, item);
        const existing = await this.findExisting(db, userId, id, item);
        if (existing) return { saved: existing, isNew: false };
        await this.checkRoom(db, userId, item);
        const created = await this.createRow(db, attempt, ready);
        return { saved: created, isNew: true };
      });
      if (!isNew) await this.discard(attempt);
      return saved;
    } catch (error) {
      const saved = await this.discard(attempt);
      if (saved) return saved;
      throw isDuplicate(error) ? this.idInUse() : error;
    }
  }

  /**
   * Removes the files of an attempt that did not save its row. If the
   * connection failed at the last moment, the row may have been saved after
   * all: then this keeps the files and returns what was saved. Never fails.
   */
  private async discard({
    userId,
    item,
    fileKey,
  }: Attempt<Item>): Promise<Saved | null> {
    try {
      const saved = await this.prisma.$transaction(async (db) => {
        // Waits for the attempt if the database is still saving its row, which
        // could not be seen yet.
        await lockItem(db, userId, item.itemType, item.itemId);
        return this.findByFileKey(db, userId, fileKey);
      });
      if (!saved) await this.removeFiles(fileKey);
      return saved;
    } catch (error) {
      this.logger.error(
        `Unused ${this.noun} files may be left: ${describeError(error)}`,
      );
      return null;
    }
  }

  /** Finds what an earlier attempt saved, and refuses an ID used elsewhere. */
  private async findExisting(
    db: Prisma.TransactionClient,
    userId: string,
    id: string,
    item: Item,
  ): Promise<Saved | null> {
    // Looks at every user's, because IDs are shared. The message is the same
    // whoever it belongs to, so as not to reveal that.
    if (!(await this.isUsed(db, id))) return null;
    const existing = await this.findOnItem(db, userId, id, item);
    if (!existing) throw this.idInUse();
    return existing;
  }

  private idInUse() {
    return new ConflictException(`This ${this.noun} ID is already used`);
  }
}
