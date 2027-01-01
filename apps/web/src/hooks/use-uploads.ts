import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { DescribedKind } from '@/hooks/use-description-autosave';
import { notifyFailure } from '@/lib/notify';

export type Upload = {
  /** Kept when trying again, so that the file cannot be added twice. */
  id: string;
  file: File;
  error: Error | null;
};

/** Adds files one at a time, because the API refuses more than that. */
export function useUploads(
  kind: DescribedKind,
  item: 'image' | 'cover' | 'attachment',
  /** Fails with an `UploadFileError` if trying again would not help. */
  send: (id: string, file: File) => Promise<unknown>,
) {
  const queryClient = useQueryClient();
  const [uploads, setUploads] = useState<Upload[]>([]);
  const { mutateAsync } = useMutation({
    // Uploads in the same scope wait for each other, on every page. Images,
    // covers and attachments share one, as they do in the API.
    scope: { id: 'uploads' },
    mutationFn: ({ id, file }: Pick<Upload, 'id' | 'file'>) => send(id, file),
    // Both also happen after leaving the page, which does not stop uploads.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [`${kind}s`] }),
    onError: (error) => notifyFailure({ verb: 'add', item }, error),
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
    waiting: uploads.filter(({ error }) => !error),
    failed: uploads.filter(({ error }) => error),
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
