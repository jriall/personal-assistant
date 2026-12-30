import { generateKeyPairSync } from 'node:crypto';
import type { ConfigService } from '@nestjs/config';
import {
  Storage,
  type Bucket,
  type StorageOptions,
} from '@google-cloud/storage';
import { GoogleAuth, JWT } from 'google-auth-library';
import type { Env } from '../config/env.js';

/**
 * The library's own retries must stay off: in 9.1.0 they ignore every limit, so
 * when Cloud Storage is unavailable they never stop, and then crash the API.
 */
const NO_RETRIES: StorageOptions = { retryOptions: { autoRetry: false } };

/** Connects to a private bucket, or to one in the stand-in if there is one. */
export function openBucket(
  config: ConfigService<Env, true>,
  name: string,
  /** For each request, in milliseconds. */
  timeout: number,
): Bucket {
  const limits = { ...NO_RETRIES, timeout };
  const endpoint = config.get('IMAGES_ENDPOINT', { infer: true });
  // On Cloud Run, this signs in as the API's own account, and asks Google to
  // sign links.
  const storage = new Storage(
    endpoint ? { ...limits, ...standIn(endpoint) } : limits,
  );
  return storage.bucket(name);
}

/**
 * Saves a file under a new name, and never replaces one. The labels say what it
 * is if its row in the database is ever lost.
 */
export async function saveFile(
  bucket: Bucket,
  name: string,
  content: Buffer,
  {
    contentType,
    contentDisposition,
    labels,
  }: {
    contentType: string;
    contentDisposition?: string;
    labels: Record<string, string>;
  },
) {
  const save = () =>
    bucket.file(name).save(content, {
      resumable: false,
      contentType,
      metadata: { contentDisposition, metadata: labels },
      preconditionOpts: { ifGenerationMatch: 0 },
    });
  try {
    await save();
  } catch {
    await save().catch((error: unknown) => {
      // Every name is new, so the first try did save it, but the reply was lost.
      if (!alreadyExists(error)) throw error;
    });
  }
}

/** Succeeds if the file has already gone. */
export const removeFile = (bucket: Bucket, name: string) =>
  bucket.file(name).delete({ ignoreNotFound: true });

/** A link that lets anyone who has it see the file, until it expires. */
export async function signLink(bucket: Bucket, name: string, expires: Date) {
  const [url] = await bucket
    .file(name)
    .getSignedUrl({ version: 'v4', action: 'read', expires });
  return url;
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
