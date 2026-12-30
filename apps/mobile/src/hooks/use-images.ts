import type { Image, UploadItemType } from '@personal-assistant/api-client';
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import type { ImagePickerAsset } from 'expo-image-picker';
import { useEffect, useRef, useState } from 'react';
import { addImage, deleteImage, getImageLinks } from '@/lib/api';
import { deleteFile, shrinkImage } from '@/lib/image-files';
import { showFailure } from '@/lib/toast';

/** Links last 10 minutes. Stops short, so that they work when they are used. */
const LINKS_FRESH = 9 * 60_000;

export type Upload = {
  /** Kept when trying again, so that the image cannot be added twice. */
  id: string;
  /** A temporary copy, deleted once it has been added or given up on. */
  file: Pick<ImagePickerAsset, 'uri' | 'mimeType'>;
  error: Error | null;
};

/** Adds images one at a time, because the API refuses more than that. */
export function useImageUploads(kind: UploadItemType, itemId: string) {
  const queryClient = useQueryClient();
  const [uploads, setUploads] = useState<Upload[]>([]);
  const { mutateAsync } = useMutation({
    // Uploads in the same scope wait for each other, on every screen.
    scope: { id: 'images' },
    mutationFn: async ({ id, file }: Upload) => {
      const copy = await shrinkImage(file);
      try {
        await addImage(kind, itemId, id, copy);
      } finally {
        deleteFile(copy);
      }
    },
    // Also happens after leaving the screen, which does not stop uploads.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [`${kind}s`] }),
  });

  const isOpen = useRef(false);
  /** The files of failed uploads, which can be tried again until leaving. */
  const failedFiles = useRef(new Set<string>());
  useEffect(() => {
    const files = failedFiles.current;
    isOpen.current = true;
    return () => {
      isOpen.current = false;
      files.forEach(deleteFile);
      files.clear();
    };
  }, []);

  const remove = ({ id, file }: Upload) => {
    failedFiles.current.delete(file.uri);
    deleteFile(file.uri);
    setUploads((all) => all.filter((upload) => upload.id !== id));
  };
  const setError = (id: string, error: Error | null) =>
    setUploads((all) =>
      all.map((upload) => (upload.id === id ? { ...upload, error } : upload)),
    );
  const start = (upload: Upload) =>
    void mutateAsync(upload).then(
      () => remove(upload),
      (error: Error) => {
        if (isOpen.current) {
          failedFiles.current.add(upload.file.uri);
          setError(upload.id, error);
        } else {
          // Its screen can no longer show this, or try again.
          deleteFile(upload.file.uri);
          showFailure({ verb: 'add', item: 'image' }, error);
        }
      },
    );

  return {
    uploads,
    remove,
    add(files: Upload['file'][]) {
      const added = files.map((file) => ({
        id: randomUUID(),
        file,
        error: null,
      }));
      setUploads((all) => [...all, ...added]);
      added.forEach(start);
    },
    retry(upload: Upload) {
      failedFiles.current.delete(upload.file.uri);
      setError(upload.id, null);
      start(upload);
    },
  };
}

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
