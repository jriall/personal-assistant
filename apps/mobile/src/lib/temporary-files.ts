import { Directory, File, Paths } from 'expo-file-system';

/** Where attachments are put for another app to show. */
export const OPENED_ATTACHMENTS = 'Attachments';

export function deleteFile(uri: string) {
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // Tried again the next time the app starts.
  }
}

/**
 * Removes copies of images and attachments that were left behind, such as when
 * Android stops the app.
 */
export function deleteTemporaryFiles() {
  // The others are where the pickers and the image converter save files.
  for (const name of [
    'ImagePicker',
    'ImageManipulator',
    'DocumentPicker',
    OPENED_ATTACHMENTS,
  ]) {
    try {
      const folder = new Directory(Paths.cache, name);
      if (folder.exists) folder.delete();
    } catch {
      // Tried again the next time the app starts.
    }
  }
}
