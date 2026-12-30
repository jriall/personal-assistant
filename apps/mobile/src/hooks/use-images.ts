import type { Image, UploadItemType } from '@personal-assistant/api-client';
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type { ImagePickerAsset } from 'expo-image-picker';
import { useUploads } from '@/hooks/use-uploads';
import { addImage, deleteImage, getImageLinks } from '@/lib/api';
import { shrinkImage } from '@/lib/image-files';
import { deleteFile } from '@/lib/temporary-files';

/** Links last 10 minutes. Stops short, so that they work when they are used. */
const LINKS_FRESH = 9 * 60_000;

export const useImageUploads = (kind: UploadItemType, itemId: string) =>
  useUploads(
    kind,
    'image',
    async (id, file: Pick<ImagePickerAsset, 'uri' | 'mimeType'>) => {
      const copy = await shrinkImage(file);
      try {
        await addImage(kind, itemId, id, copy);
      } finally {
        deleteFile(copy);
      }
    },
  );

/** Links to an item's images, which are only ever kept in memory. */
export function useImageLinks(
  kind: UploadItemType,
  itemId: string,
  images: Image[],
) {
  const query = useQuery({
    queryKey: ['image-links', kind, itemId, images.map(({ id }) => id)],
    queryFn: () => getImageLinks(kind, itemId),
    enabled: images.length > 0,
    staleTime: LINKS_FRESH,
    // They are of no use after this.
    gcTime: LINKS_FRESH,
    // Keeps showing the others when one is added or deleted.
    placeholderData: keepPreviousData,
  });
  return {
    query,
    linksOf: (id: string) => query.data?.items.find((item) => item.id === id),
    /** Gets new links when one has stopped working, but not over and over. */
    refresh() {
      if (Date.now() - query.dataUpdatedAt > 60_000) void query.refetch();
    },
  };
}

/** The viewer shows why it failed, because it covers messages. */
export function useDeleteImage(kind: UploadItemType) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteImage,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [`${kind}s`] }),
  });
}
