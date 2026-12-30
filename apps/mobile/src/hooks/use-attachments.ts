import type {
  Attachment,
  UploadItemType,
} from '@personal-assistant/api-client';
import {
  checkAttachmentFile,
  toAttachmentName,
} from '@personal-assistant/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { DocumentPickerAsset } from 'expo-document-picker';
import { useEffect, useRef } from 'react';
import { useUploads } from '@/hooks/use-uploads';
import { addAttachment, deleteAttachment } from '@/lib/api';
import { openAttachment } from '@/lib/attachment-files';
import { showFailure } from '@/lib/toast';

export const useAttachmentUploads = (kind: UploadItemType, itemId: string) =>
  useUploads(
    kind,
    'attachment',
    async (
      id,
      {
        uri,
        name,
        mimeType,
        size,
      }: Pick<DocumentPickerAsset, 'uri' | 'name' | 'mimeType' | 'size'>,
    ) => {
      // Android does not always know the type or size. The API checks both.
      checkAttachmentFile({ name, type: mimeType ?? '', size: size ?? 0 });
      await addAttachment(kind, itemId, id, uri, toAttachmentName(name));
    },
  );

/** Long enough for the largest file on a slow connection. */
const DOWNLOAD_TIMEOUT = 2 * 60_000;

/** Opens attachments in another app, unless the user leaves the screen first. */
export function useOpenAttachment() {
  const download = useRef<AbortController>(null);
  useEffect(() => () => download.current?.abort(), []);
  const { mutate, isPending, variables } = useMutation({
    mutationFn: async (attachment: Attachment) => {
      const controller = new AbortController();
      download.current = controller;
      const timer = setTimeout(() => controller.abort(), DOWNLOAD_TIMEOUT);
      try {
        await openAttachment(attachment, controller.signal);
      } finally {
        clearTimeout(timer);
      }
    },
  });
  return {
    openingId: isPending ? variables.id : undefined,
    open: (attachment: Attachment) =>
      mutate(attachment, {
        // Given here, so that nothing is said after leaving the screen.
        onError: (error) =>
          showFailure({ verb: 'open', item: 'attachment' }, error),
      }),
  };
}

export function useDeleteAttachment(kind: UploadItemType) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteAttachment,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [`${kind}s`] }),
    onError: (error) =>
      showFailure({ verb: 'delete', item: 'attachment' }, error),
  });
}
