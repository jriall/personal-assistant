import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Bucket } from '@google-cloud/storage';
import type { Env } from '../config/env.js';
import {
  openBucket,
  removeFile,
  saveFile,
  signLink,
  waitForAll,
} from '../uploads/cloud-storage.js';
import type { CleanImage } from './clean-image.js';

/** The names of an image's two files. */
const filesOf = (key: string) => ({
  image: `${key}/image.webp`,
  thumbnail: `${key}/thumbnail.webp`,
});

/** Every request to the API but one must finish within 30 seconds. */
const TIMEOUT = 5000;

/** Keeps the files of images in a private Cloud Storage bucket. */
@Injectable()
export class ImageStorage {
  private readonly bucket: Bucket;

  constructor(config: ConfigService<Env, true>) {
    this.bucket = openBucket(
      config,
      config.get('IMAGES_BUCKET', { infer: true }),
      TIMEOUT,
    );
  }

  /** Saves both files. */
  async save(
    key: string,
    { image, thumbnail }: CleanImage,
    labels: Record<string, string>,
  ) {
    const names = filesOf(key);
    const options = { contentType: 'image/webp', labels };
    // Waits for both even if one fails, so that the caller can remove both. One
    // that timed out could still appear later. That is rare, and only wastes
    // the space, so nothing looks for it.
    await waitForAll([
      saveFile(this.bucket, names.image, image, options),
      saveFile(this.bucket, names.thumbnail, thumbnail, options),
    ]);
  }

  /** Succeeds if the files have already gone. */
  async remove(key: string) {
    await waitForAll(
      Object.values(filesOf(key)).map((name) => removeFile(this.bucket, name)),
    );
  }

  /** Links that let anyone who has them see the files, until they expire. */
  async link(key: string, expires: Date) {
    const { image, thumbnail } = filesOf(key);
    const [url, thumbnailUrl] = await Promise.all([
      signLink(this.bucket, image, expires),
      signLink(this.bucket, thumbnail, expires),
    ]);
    return { url, thumbnailUrl };
  }

  /** The same for only the smaller copy, as each link can be a request. */
  linkThumbnail(key: string, expires: Date) {
    return signLink(this.bucket, filesOf(key).thumbnail, expires);
  }
}
