import type { Image } from '@personal-assistant/api-client';
import { checkImageFile } from '@personal-assistant/shared';
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useState } from 'react';
import { useChange } from '@/hooks/use-change';
import type { DescribedKind } from '@/hooks/use-description-autosave';
import { addImage, deleteImage, getImageLinks } from '@/lib/api';
import { notifyFailure } from '@/lib/notify';

/** Links last 10 minutes. Stops short, so that they work when they are used. */
const LINKS_FRESH = 9 * 60_000;

export type Upload = {
  /** Kept when trying again, so that the image cannot be added twice. */
  id: string;
  file: File;
  error: Error | null;
};

/** Adds images one at a time, because the API refuses more than that. */
export function useImageUploads(kind: DescribedKind, itemId: string) {
  const queryClient = useQueryClient();
  const [uploads, setUploads] = useState<Upload[]>([]);
  const { mutateAsync } = useMutation({
    // Uploads in the same scope wait for each other, on every page.
    scope: { id: 'images' },
    mutationFn: async ({ id, file }: Pick<Upload, 'id' | 'file'>) => {
      checkImageFile(file);
      await addImage(kind, itemId, id, file);
    },
    // Both also happen after leaving the page, which does not stop uploads.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [`${kind}s`] }),
    onError: (error) => notifyFailure({ verb: 'add', item: 'image' }, error),
  });

  const remove = (id: string) =>
    setUploads((all) => all.filter((upload) => upload.id !== id));
  const setError = (id: string, error: Error | null) =>
    setUploads((all) =>
      all.map((upload) => (upload.id === id ? { ...upload, error } : upload)),
    );
  const start = ({ id, file }: Pick<Upload, 'id' | 'file'>) =>
    void mutateAsync({ id, file }).then(
      () => remove(id),
      (error: Error) => setError(id, error),
    );

  return {
    uploads,
    remove,
    add(files: File[]) {
      const added = files.map((file) => ({
        id: crypto.randomUUID(),
        file,
        error: null,
      }));
      setUploads((all) => [...all, ...added]);
      added.forEach(start);
    },
    retry(upload: Upload) {
      setError(upload.id, null);
      start(upload);
    },
  };
}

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
    /** Gets new links when one has stopped working, but not over and over. */
    refresh() {
      if (Date.now() - query.dataUpdatedAt > 60_000) void query.refetch();
    },
  };
}

export const useDeleteImage = (kind: DescribedKind) =>
  useChange({ verb: 'delete', item: 'image' }, [`${kind}s`], deleteImage);
