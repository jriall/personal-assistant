import {
  checkAttachmentFile,
  toAttachmentName,
} from '@personal-assistant/shared';
import { useChange } from '@/hooks/use-change';
import type { DescribedKind } from '@/hooks/use-description-autosave';
import { useUploads } from '@/hooks/use-uploads';
import { addAttachment, deleteAttachment } from '@/lib/api';

export const useAttachmentUploads = (kind: DescribedKind, itemId: string) =>
  useUploads(kind, 'attachment', async (id, file) => {
    checkAttachmentFile(file);
    await addAttachment(kind, itemId, id, file, toAttachmentName(file.name));
  });

export const useDeleteAttachment = (kind: DescribedKind) =>
  useChange(
    { verb: 'delete', item: 'attachment' },
    [`${kind}s`],
    deleteAttachment,
  );
