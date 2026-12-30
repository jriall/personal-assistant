import type { Attachment } from '@personal-assistant/api-client';
import { ATTACHMENT_TYPES, UserError } from '@personal-assistant/shared';
import {
  getDocumentAsync,
  type DocumentPickerAsset,
} from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { apiUrl, getAttachmentLink } from './api';
import { toStorageSource } from './storage-source';
import { OPENED_ATTACHMENTS } from './temporary-files';

/** Copies of what was chosen. Empty if the user went back. */
export async function pickAttachments(): Promise<DocumentPickerAsset[]> {
  try {
    const { assets } = await getDocumentAsync({
      type: ATTACHMENT_TYPES,
      multiple: true,
    });
    return assets ?? [];
  } catch {
    // Such as one in an online drive. The original error can hold its name.
    throw new UserError('Android could not read what was chosen.');
  }
}

/** Android limits names to 255 bytes, and a character can take four. */
const NAME_MAX = 60;

/** The ending is kept, and nothing can lead to another folder. */
export const toFileName = (name: string) =>
  [...name.replace(/[/\\]/g, '_')]
    .slice(-NAME_MAX)
    .join('')
    .replace(/^\.+/, '_');

/**
 * Downloads an attachment and shows it in another app, which can only read that
 * one file. The copy is deleted when this app next starts or the session ends,
 * because nothing says when the other app has finished with it.
 */
export async function openAttachment(
  { id, name, mimeType }: Attachment,
  signal: AbortSignal,
) {
  const { url } = await getAttachmentLink(id);
  const { uri, headers } = toStorageSource(url, apiUrl);
  let file: File;
  try {
    const folder = new Directory(Paths.cache, OPENED_ATTACHMENTS, id);
    // Left from opening it before, perhaps with only part of the file.
    if (folder.exists) folder.delete();
    folder.create({ intermediates: true });
    file = await File.downloadFileAsync(
      uri,
      new File(folder, toFileName(name)),
      { headers, signal },
    );
  } catch {
    // The original error can hold the link.
    throw new UserError(
      'It could not be downloaded. Check your connection and try again.',
    );
  }
  if (signal.aborted) return;
  if (!(await file.canPreview({ mimeType }))) {
    throw new UserError('No app on this phone can show this type of file.');
  }
  await file.preview({ mimeType });
}
