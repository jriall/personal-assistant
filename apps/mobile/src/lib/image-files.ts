import { UploadFileError, UserError } from '@personal-assistant/shared';
import { Directory, File, Paths } from 'expo-file-system';
import { Image } from 'expo-image';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import {
  launchCameraAsync,
  launchImageLibraryAsync,
  requestCameraPermissionsAsync,
  type ImagePickerAsset,
} from 'expo-image-picker';

/** The longest side of what the API stores. */
const SIDE_MAX = 2560;

export type ImageSource = 'camera' | 'photos';

/** Copies of what was taken or chosen. Empty if the user went back. */
export async function pickImages(
  source: ImageSource,
  limit: number,
): Promise<ImagePickerAsset[]> {
  if (source === 'camera') {
    const { granted } = await requestCameraPermissionsAsync();
    if (!granted) {
      throw new UserError(
        "Allow this app to use the camera in Android's settings, then try again.",
      );
    }
    return (await launchCameraAsync({ mediaTypes: ['images'] })).assets ?? [];
  }
  const { assets } = await launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    orderedSelection: true,
    selectionLimit: limit,
  });
  return assets ?? [];
}

/**
 * Makes a smaller copy that the API accepts, which HEIC photos are not. The
 * caller must delete it.
 */
export async function shrinkImage({
  uri,
  mimeType,
}: Pick<ImagePickerAsset, 'uri' | 'mimeType'>) {
  // JPEG would turn transparent parts black, which photos do not have.
  const canBeTransparent = ['image/png', 'image/webp'].includes(mimeType ?? '');
  try {
    // Never makes a small image larger.
    const context = ImageManipulator.manipulate(uri, {
      maxWidth: SIDE_MAX,
      maxHeight: SIDE_MAX,
    });
    const image = await context.renderAsync();
    try {
      const saved = await image.saveAsync({
        format: canBeTransparent ? SaveFormat.WEBP : SaveFormat.JPEG,
        // The API compresses it again, so keep more detail than it will.
        compress: 0.92,
      });
      return saved.uri;
    } finally {
      // Otherwise it stays in memory until JavaScript next clears up.
      image.release();
      context.release();
    }
  } catch {
    // The original error can hold the name of the file.
    throw new UploadFileError('This image could not be opened');
  }
}

export function deleteFile(uri: string) {
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // Tried again the next time the app starts.
  }
}

/** Removes copies that were left behind, such as when Android stops the app. */
export function deleteTemporaryImages() {
  // Where the picker and the converter save files.
  for (const name of ['ImagePicker', 'ImageManipulator']) {
    try {
      const folder = new Directory(Paths.cache, name);
      if (folder.exists) folder.delete();
    } catch {
      // Tried again the next time the app starts.
    }
  }
}

/** Removes every image that was saved or is still in memory. */
export function forgetImages() {
  deleteTemporaryImages();
  for (const clear of [Image.clearDiskCache, Image.clearMemoryCache]) {
    // Tried again the next time the app starts signed out.
    clear().catch(() => {});
  }
}
