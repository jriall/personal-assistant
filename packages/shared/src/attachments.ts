import { UploadFileError } from './uploads';

// The API has the same limits. Checking first saves sending a large file.

/** The most attachments that an item can have. */
export const ATTACHMENTS_MAX = 20;
export const ATTACHMENT_TYPES = ['application/pdf'];
const SIZE_MAX = 20 * 1024 * 1024;
const NAME_MAX = 255;

/** How long adding one can take, which is all that Cloud Run allows. */
export const ATTACHMENT_TIMEOUT = 60_000;

/** Throws if the API would refuse the file. */
export function checkAttachmentFile({
  name,
  type,
  size,
}: {
  name: string;
  /** Empty if it is not known. */
  type: string;
  size: number;
}) {
  // The API judges the content, so either is enough to try.
  if (!ATTACHMENT_TYPES.includes(type) && !/\.pdf$/i.test(name)) {
    throw new UploadFileError('Only PDFs can be attached');
  }
  if (size > SIZE_MAX) {
    throw new UploadFileError('Attachments can be up to 20 MB');
  }
}

/**
 * The name to send, which the API accepts whatever the file was called. A long
 * one is cut before its ending.
 */
export function toAttachmentName(name: string) {
  // Slashes and everything outside these two ranges, which is control characters.
  const clean =
    name.replace(/[^ -~\u00a0-\uffff]|[/\\]/g, '_').trim() || 'Attachment';
  if (clean.length <= NAME_MAX) return clean;
  const ending = /\.[^.]{1,10}$/.exec(clean)?.[0] ?? '';
  // Never half of a character that takes two places, such as an emoji.
  const start = clean
    .slice(0, NAME_MAX - ending.length)
    .replace(/[\uD800-\uDBFF]$/, '');
  return start + ending;
}

/** How much of the end of a name stays visible when it does not fit. */
const TAIL = 10;

/** Splits a name, so that only its start has to be cut to fit. */
export function splitName(name: string) {
  const characters = [...name];
  return {
    start: characters.slice(0, -TAIL).join(''),
    end: characters.slice(-TAIL).join(''),
  };
}

/** Such as 2.4 MB. Counts in the same way as the limit above. */
export function formatSize(bytes: number) {
  const kilobytes = Math.max(1, Math.round(bytes / 1024));
  return kilobytes < 1024
    ? `${kilobytes} KB`
    : `${Number((bytes / 1024 / 1024).toFixed(1))} MB`;
}
