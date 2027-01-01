import type { Image } from '@personal-assistant/api-client';
import { checkImageFile, IMAGE_TYPES } from '@personal-assistant/shared';
import {
  keepPreviousData,
  useQuery,
  type UseQueryResult,
} from '@tanstack/react-query';
import { useChange } from '@/hooks/use-change';
import type { DescribedKind } from '@/hooks/use-description-autosave';
import { useUploads } from '@/hooks/use-uploads';
import { addImage, deleteImage, getImageLinks } from '@/lib/api';

// HEIC cannot be added, but can be chosen, so that a message can say why.
export const IMAGE_ACCEPT = [...IMAGE_TYPES, '.heic', '.heif'].join();

/** Links last 10 minutes. Stops short, so that they work when they are used. */
export const LINKS_FRESH = 9 * 60_000;

/** Gets new links when one has stopped working, but not over and over. */
export function refreshLinks(query: UseQueryResult) {
  if (Date.now() - query.dataUpdatedAt > 60_000) void query.refetch();
}

export const useImageUploads = (kind: DescribedKind, itemId: string) =>
  useUploads(kind, 'image', async (id, file) => {
    checkImageFile(file);
    await addImage(kind, itemId, id, file);
  });

/** Links to an item's images, which are only ever kept in memory. */
export function useImageLinks(
  kind: DescribedKind,
  itemId: string,
  images: Image[],
) {
  const query = useQuery({
    queryKey: ['image-links', kind, itemId, images.map(({ id }) => id)],
    queryFn: () => getImageLinks(kind, itemId),
    enabled: images.length > 0,
    staleTime: LINKS_FRESH,
    // Keeps showing the others when one is added or deleted.
    placeholderData: keepPreviousData,
  });
  return {
    query,
    linksOf: (id: string) => query.data?.items.find((item) => item.id === id),
    refresh: () => refreshLinks(query),
  };
}

export const useDeleteImage = (kind: DescribedKind) =>
  useChange({ verb: 'delete', item: 'image' }, [`${kind}s`], deleteImage);
