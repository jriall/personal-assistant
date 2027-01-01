import { BadRequestException, Logger } from '@nestjs/common';
import sharp, { type Metadata, type SharpOptions } from 'sharp';
import { describeError } from '../errors/describe-error.js';

const IMAGE_SIDE = 2560;
const THUMBNAIL_SIDE = 400;
/** Enough for a 50-megapixel phone camera. */
const PIXELS_MAX = 50_000_000;
/**
 * Most images are read a few lines at a time, but some must be held in memory
 * whole. The API has 512 MB in all, and stops if it runs out.
 */
const WHOLE_IMAGE_BYTES_MAX = 128 * 1024 * 1024;
/**
 * Seconds, for each of the two files. Requests are stopped after 30, which also
 * has to cover receiving and saving. The largest images take about 2 in all.
 */
const TIMEOUT = 8;

const logger = new Logger('CleanImage');

/** Keeps small text in screenshots readable. */
const WEBP = { quality: 85, smartSubsample: true };

// Everything else that libvips can open is more code for a malicious file to
// attack, so leave only the formats that are accepted.
sharp.block({ operation: ['VipsForeignLoad'] });
sharp.unblock({
  operation: [
    'VipsForeignLoadJpegBuffer',
    'VipsForeignLoadPngBuffer',
    'VipsForeignLoadWebpBuffer',
  ],
});
// Remembering earlier work is no use here, and memory is short.
sharp.cache(false);
sharp.concurrency(1);

export type CleanImage = {
  image: Buffer;
  thumbnail: Buffer;
  /** Of the image, not the thumbnail. */
  width: number;
  height: number;
};

/**
 * Makes new files from an uploaded one, which must be a still JPEG, PNG or WebP
 * image. They hold only pixels, so location and other metadata are left behind.
 */
export async function cleanImage(
  upload: Buffer,
  /** The longest side of the smaller copy. */
  thumbnailSide = THUMBNAIL_SIDE,
): Promise<CleanImage> {
  await checkHeader(upload);
  try {
    const { data: image, info } = await resize(upload, IMAGE_SIDE);
    const { data: thumbnail } = await resize(image, thumbnailSide);
    return { image, thumbnail, width: info.width, height: info.height };
  } catch (error) {
    logRefusal(error);
    throw new BadRequestException(
      error instanceof Error && error.message.startsWith('timeout')
        ? 'This image took too long to open. Try a smaller copy'
        : 'This image could not be read',
    );
  }
}

/** Usually the file is at fault, but this shows it when we are. */
const logRefusal = (error: unknown) =>
  logger.warn(`Image refused: ${describeError(error)}`);

/** The size of an image as it is seen, or null if it cannot be opened. */
export async function imageSize(file: Buffer) {
  try {
    const { autoOrient } = await sharp(file, {
      limitInputPixels: PIXELS_MAX,
    }).metadata();
    return autoOrient;
  } catch {
    return null;
  }
}

/** Reads only the start of the file, before anything is decoded. */
async function checkHeader(upload: Buffer) {
  const header = await readHeader(upload);
  if ((header.pages ?? 1) > 1 || isAnimatedPng(upload)) {
    throw new BadRequestException('Animated images cannot be added');
  }
  if (header.width * header.height > PIXELS_MAX) {
    throw new BadRequestException(
      'This image is too large. The most is 50 megapixels',
    );
  }
  if (wholeImageBytes(header) > WHOLE_IMAGE_BYTES_MAX) {
    throw new BadRequestException(
      'This image is too large to open. Try a smaller copy',
    );
  }
}

async function readHeader(upload: Buffer) {
  try {
    // The caller checks the size instead, to give a clearer message.
    return await sharp(upload, { limitInputPixels: false }).metadata();
  } catch (error) {
    logRefusal(error);
    throw new BadRequestException(
      'Only JPEG, PNG and WebP images can be added',
    );
  }
}

/** How much memory the image itself needs, if it cannot be read in parts. */
export function wholeImageBytes(
  header: Pick<
    Metadata,
    | 'width'
    | 'height'
    | 'channels'
    | 'format'
    | 'depth'
    | 'orientation'
    | 'isProgressive'
    | 'chromaSubsampling'
  >,
): number {
  const { width, height, channels, format, isProgressive } = header;
  const isJpeg = format === 'jpeg';
  // Only JPEGs can be made smaller before they are turned the right way up.
  const isTurned = !isJpeg && (header.orientation ?? 1) > 1;
  if (!isProgressive && !isTurned) return 0;
  // A progressive JPEG is held as numbers of 2 bytes each.
  const bytes = isJpeg || header.depth === 'ushort' ? 2 : 1;
  const samples =
    isJpeg && header.chromaSubsampling === '4:2:0' ? 1.5 : channels;
  return width * height * samples * bytes;
}

function resize(input: Buffer, side: number) {
  const options: SharpOptions = {
    autoOrient: true,
    limitInputPixels: PIXELS_MAX,
    // Some phones' photos cause harmless warnings, which are errors by default.
    failOn: 'error',
  };
  return sharp(input, options)
    .resize({
      width: side,
      height: side,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .webp(WEBP)
    .timeout({ seconds: TIMEOUT })
    .toBuffer({ resolveWithObject: true });
}

const PNG_SIGNATURE = Buffer.from('89504e470d0a1a0a', 'hex');

/**
 * libvips silently reads an animated PNG as a still one. Such a file has an
 * `acTL` part before its first pixels, which are in `IDAT`.
 */
function isAnimatedPng(file: Buffer): boolean {
  if (!file.subarray(0, 8).equals(PNG_SIGNATURE)) return false;
  // Each part is its length, its name, its content and a checksum.
  for (let at = 8; at + 8 <= file.length; at += 12 + file.readUInt32BE(at)) {
    const name = file.toString('latin1', at + 4, at + 8);
    if (name === 'acTL') return true;
    if (name === 'IDAT') return false;
  }
  return false;
}
