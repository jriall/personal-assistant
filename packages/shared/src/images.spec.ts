import { expect, it } from 'vitest';
import { checkImageFile } from './images';

const photo = { name: 'photo.jpg', type: 'image/jpeg', size: 8 * 1024 * 1024 };

it.each([
  photo,
  { ...photo, type: 'image/png' },
  { ...photo, type: 'image/webp' },
])('accepts $type up to 8 MB', (file) => {
  expect(() => checkImageFile(file)).not.toThrow();
});

it.each([
  [{ ...photo, size: photo.size + 1 }, /8 MB/],
  [{ ...photo, type: 'image/gif' }, /Only JPEG/],
  [{ ...photo, type: 'image/heic' }, /phone app/],
  [{ ...photo, name: 'IMG_1.HEIC', type: '' }, /phone app/],
])('refuses %o', (file, message) => {
  expect(() => checkImageFile(file)).toThrow(message);
});
