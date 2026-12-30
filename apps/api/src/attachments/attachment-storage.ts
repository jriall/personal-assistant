import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Bucket } from '@google-cloud/storage';
import type { Env } from '../config/env.js';
import {
  openBucket,
  removeFile,
  saveFile,
  signLink,
} from '../uploads/cloud-storage.js';

/** Longer than for images, because these files can be larger. */
const TIMEOUT = 10_000;

/** Keeps attachments in a private Cloud Storage bucket, each under its key. */
@Injectable()
export class AttachmentStorage {
  private readonly bucket: Bucket;

  constructor(config: ConfigService<Env, true>) {
    this.bucket = openBucket(
      config,
      config.get('ATTACHMENTS_BUCKET', { infer: true }),
      TIMEOUT,
    );
  }

  save(
    key: string,
    content: Buffer,
    { name, mimeType }: { name: string; mimeType: string },
    labels: Record<string, string>,
  ) {
    return saveFile(this.bucket, key, content, {
      contentType: mimeType,
      // Set here and not in links, which would then hold the name.
      contentDisposition: showAs(name),
      labels: { ...labels, name },
    });
  }

  /** Succeeds if the file has already gone. */
  async remove(key: string) {
    await removeFile(this.bucket, key);
  }

  /** A link that lets anyone who has it see the file, until it expires. */
  link(key: string, expires: Date) {
    return signLink(this.bucket, key, expires);
  }
}

/**
 * Asks browsers to show the file instead of saving it, and gives the name for
 * when it is saved. This is how names with accents are written (RFC 8187).
 */
const showAs = (name: string) => {
  const encoded = encodeURIComponent(name.toWellFormed()).replace(
    /['()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `inline; filename*=UTF-8''${encoded}`;
};
