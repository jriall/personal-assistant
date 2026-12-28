import { UserError } from './errors';

// The API has the same limits. Checking first saves sending a large file.

/** The most images that an item can have. */
export const IMAGES_MAX = 20;
const SIZE_MAX = 8 * 1024 * 1024;

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** The file itself is the problem, so trying again would not help. */
export class ImageFileError extends UserError {}

/** Throws if the API would refuse the file. */
export function checkImageFile({
  name,
  type,
  size,
}: {
  name: string;
  type: string;
  size: number;
}) {
  // Some browsers do not know this type, and leave it empty.
  if (/^image\/hei[cf]/.test(type) || /\.hei[cf]$/i.test(name)) {
    throw new ImageFileError(
      'HEIC photos can only be added from the phone app. You can also save it as a JPEG first.',
    );
  }
  if (!IMAGE_TYPES.includes(type)) {
    throw new ImageFileError('Only JPEG, PNG and WebP images can be added');
  }
  if (size > SIZE_MAX) throw new ImageFileError('Images can be up to 8 MB');
}
