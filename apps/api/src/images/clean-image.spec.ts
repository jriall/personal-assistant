import { Logger } from '@nestjs/common';
import sharp from 'sharp';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanImage, wholeImageBytes } from './clean-image.js';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('wholeImageBytes', () => {
  const image = {
    width: 1000,
    height: 1000,
    channels: 3,
    format: 'jpeg',
    depth: 'uchar',
    isProgressive: true,
    chromaSubsampling: '4:4:4',
  } as const;
  const png = {
    ...image,
    format: 'png',
    chromaSubsampling: undefined,
  } as const;
  const still = { isProgressive: false } as const;

  it.each([
    ['an ordinary JPEG', { ...image, ...still }, 0],
    ['a turned JPEG', { ...image, ...still, orientation: 6 }, 0],
    ['a progressive JPEG', image, 6],
    ['one with less colour', { ...image, chromaSubsampling: '4:2:0' }, 3],
    ['a progressive CMYK JPEG', { ...image, channels: 4 }, 8],
    ['an ordinary PNG', { ...png, ...still, orientation: 1 }, 0],
    ['an interlaced PNG', png, 3],
    ['one with 16 bits', { ...png, channels: 4, depth: 'ushort' }, 8],
    ['a turned PNG', { ...png, ...still, orientation: 6 }, 3],
    ['a WebP', { ...png, ...still, format: 'webp' }, 0],
    [
      'a turned WebP',
      { ...png, ...still, format: 'webp', channels: 4, orientation: 3 },
      4,
    ],
  ] as const)('of %s', (_, header, megabytes) => {
    expect(wholeImageBytes(header)).toBe(megabytes * 1_000_000);
  });

  // Checks what the library says about real files, which the sums rely on.
  it.each([
    ['4:2:0', 1.5],
    ['4:4:4', 3],
  ])(
    'of a real progressive JPEG with %s',
    async (chromaSubsampling, samples) => {
      const file = await sharp({
        create: { width: 60, height: 40, channels: 3, background: 'teal' },
      })
        .jpeg({ progressive: true, chromaSubsampling })
        .toBuffer();
      const header = await sharp(file).metadata();
      expect(wholeImageBytes(header)).toBe(60 * 40 * samples * 2);
    },
  );
});

it('logs why an image was refused', async () => {
  const warn = vi.spyOn(Logger.prototype, 'warn').mockReturnValue();
  await expect(cleanImage(Buffer.from('text'))).rejects.toThrow('Only JPEG');
  expect(warn).toHaveBeenCalledWith(
    expect.stringContaining('unsupported image format'),
  );
});
