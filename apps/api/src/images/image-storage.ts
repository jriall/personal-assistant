import { generateKeyPairSync } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  Storage,
  type Bucket,
  type StorageOptions,
} from '@google-cloud/storage';
import { GoogleAuth, JWT } from 'google-auth-library';
import type { Env } from '../config/env.js';
import type { CleanImage } from './clean-image.js';

/**
 * Every request to the API must finish within 30 seconds. The library's own
 * retries must stay off: in 9.1.0 they ignore every limit, so when Cloud Storage
 * is unavailable they never stop, and then crash the API.
 */
const LIMITS: StorageOptions = {
  timeout: 5000,
  retryOptions: { autoRetry: false },
};

/** The names of an image's two files. */
const filesOf = (key: string) => ({
  image: `${key}/image.webp`,
  thumbnail: `${key}/thumbnail.webp`,
});

/** Keeps the files of images in a private Cloud Storage bucket. */
@Injectable()
export class ImageStorage {
  private readonly bucket: Bucket;

  constructor(config: ConfigService<Env, true>) {
    const endpoint = config.get('IMAGES_ENDPOINT', { infer: true });
    // On Cloud Run, this signs in as the API's own account, and asks Google to
    // sign links.
    const storage = new Storage(
      endpoint ? { ...LIMITS, ...standIn(endpoint) } : LIMITS,
    );
    this.bucket = storage.bucket(config.get('IMAGES_BUCKET', { infer: true }));
  }

  /**
   * Saves both files, and never replaces one. The labels say what a file is if
   * its row in the database is ever lost.
   */
  async save(
    key: string,
    { image, thumbnail }: CleanImage,
    labels: Record<string, string>,
  ) {
    const names = filesOf(key);
    const save = (name: string, content: Buffer) =>
      this.bucket.file(name).save(content, {
        resumable: false,
        contentType: 'image/webp',
        metadata: { metadata: labels },
        preconditionOpts: { ifGenerationMatch: 0 },
      });
    const saveWithRetry = async (name: string, content: Buffer) => {
      try {
        await save(name, content);
      } catch {
        await save(name, content).catch((error: unknown) => {
          // Every key is new, so the first try did save it, but the reply was
          // lost.
          if (!alreadyExists(error)) throw error;
        });
      }
    };
    // Waits for both even if one fails, so that the caller can remove both. One
    // that timed out could still appear later. That is rare, and only wastes
    // the space, so nothing looks for it.
    await waitForAll([
      saveWithRetry(names.image, image),
      saveWithRetry(names.thumbnail, thumbnail),
    ]);
  }

  /** Succeeds if the files have already gone. */
  async remove(key: string) {
    await waitForAll(
      Object.values(filesOf(key)).map((name) =>
        this.bucket.file(name).delete({ ignoreNotFound: true }),
      ),
    );
  }

  /** Links that let anyone who has them see the files, until they expire. */
  async link(key: string, expires: Date) {
    const sign = async (name: string) => {
      const [url] = await this.bucket
        .file(name)
        .getSignedUrl({ version: 'v4', action: 'read', expires });
      return url;
    };
    const { image, thumbnail } = filesOf(key);
    const [url, thumbnailUrl] = await Promise.all([
      sign(image),
      sign(thumbnail),
    ]);
    return { url, thumbnailUrl };
  }
}

const alreadyExists = (error: unknown) =>
  error instanceof Error && 'code' in error && error.code === 412;

/** Like Promise.all, but waits for the rest when one fails. */
export async function waitForAll(promises: Promise<unknown>[]) {
  const results = await Promise.allSettled(promises);
  const failed = results.find((result) => result.status === 'rejected');
  if (failed) throw failed.reason;
}

/** For a stand-in, which checks neither tokens nor signatures. */
function standIn(apiEndpoint: string): StorageOptions {
  const email = 'local@example.com';
  const { privateKey: key } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  const client = new JWT({ email, key });
  // Without a token, the library would ask Google for one.
  client.setCredentials({ access_token: 'local' });
  const authClient = new GoogleAuth({ authClient: client });
  authClient.jsonContent = { client_email: email }; // named in the links
  return { apiEndpoint, projectId: 'local', authClient };
}
