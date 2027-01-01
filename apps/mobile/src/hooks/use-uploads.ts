import type { UploadItemType } from '@personal-assistant/api-client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import { useEffect, useRef, useState } from 'react';
import { deleteFile } from '@/lib/temporary-files';
import { showFailure } from '@/lib/toast';

export type Upload<Chosen> = {
  /** Kept when trying again, so that the file cannot be added twice. */
  id: string;
  /** A temporary copy, deleted once it has been added or given up on. */
  file: Chosen;
  error: Error | null;
};

/** Adds files one at a time, because the API refuses more than that. */
export function useUploads<Chosen extends { uri: string }>(
  kind: UploadItemType,
  item: 'image' | 'cover' | 'attachment',
  /** Fails with an `UploadFileError` if trying again would not help. */
  send: (id: string, file: Chosen) => Promise<unknown>,
) {
  const queryClient = useQueryClient();
  const [uploads, setUploads] = useState<Upload<Chosen>[]>([]);
  const { mutateAsync } = useMutation({
    // Uploads in the same scope wait for each other, on every screen. Every kind
    // of file shares one, as they do in the API.
    scope: { id: 'uploads' },
    mutationFn: ({ id, file }: Upload<Chosen>) => send(id, file),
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

  const remove = ({ id, file }: Upload<Chosen>) => {
    failedFiles.current.delete(file.uri);
    deleteFile(file.uri);
    setUploads((all) => all.filter((upload) => upload.id !== id));
  };
  const setError = (id: string, error: Error | null) =>
    setUploads((all) =>
      all.map((upload) => (upload.id === id ? { ...upload, error } : upload)),
    );
  const start = (upload: Upload<Chosen>) =>
    void mutateAsync(upload).then(
      () => remove(upload),
      (error: Error) => {
        if (isOpen.current) {
          failedFiles.current.add(upload.file.uri);
          setError(upload.id, error);
        } else {
          // Its screen can no longer show this, or try again.
          deleteFile(upload.file.uri);
          showFailure({ verb: 'add', item }, error);
        }
      },
    );

  return {
    waiting: uploads.filter(({ error }) => !error),
    failed: uploads.filter(({ error }) => error),
    remove,
    add(files: Chosen[]) {
      const added = files.map((file) => ({
        id: randomUUID(),
        file,
        error: null,
      }));
      setUploads((all) => [...all, ...added]);
      added.forEach(start);
    },
    retry(upload: Upload<Chosen>) {
      failedFiles.current.delete(upload.file.uri);
      setError(upload.id, null);
      start(upload);
    },
  };
}
