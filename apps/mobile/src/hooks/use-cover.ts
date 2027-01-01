import type { Cover, CoverItemType } from '@personal-assistant/api-client';
import { batchCoverLinks, type Change } from '@personal-assistant/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image as Picture } from 'expo-image';
import { useState } from 'react';
import { LINKS_FRESH, refreshLinks, sendSmaller } from '@/hooks/use-images';
import { useUploads } from '@/hooks/use-uploads';
import {
  addCover,
  apiUrl,
  getCoverLink,
  getSmallCoverLinks,
  moveCover,
  removeCover,
} from '@/lib/api';
import type { ChosenImage } from '@/lib/image-files';
import { toSavedSource } from '@/lib/storage-source';
import { showFailure } from '@/lib/toast';

/** What a cover is saved on the phone as, which is always the smaller copy. */
export const savedAs = (id: string) => `cover-${id}`;

/** Adding one replaces any other. */
export const useCoverUploads = (kind: CoverItemType, itemId: string) =>
  useUploads(kind, 'cover', (id, file: ChosenImage) =>
    sendSmaller(file, (copy) => addCover(kind, itemId, id, copy)),
  );

/** A link to a cover that is not on the phone yet, only ever kept in memory. */
export function useCoverLink(cover: Cover | null, isSaved: boolean) {
  const query = useQuery({
    queryKey: ['cover-link', cover?.id],
    queryFn: () => getCoverLink(cover?.id ?? ''),
    enabled: cover !== null && !isSaved,
    staleTime: LINKS_FRESH,
    // It is of no use after this.
    gcTime: LINKS_FRESH,
  });
  return { query, refresh: () => refreshLinks(query) };
}

const getSmallCoverLink = batchCoverLinks(getSmallCoverLinks);
/** Together, so that those that are not saved then ask for links together. */
const findSavedCover = batchCoverLinks(async (ids) => {
  const paths = await Promise.all(
    ids.map((id) => Picture.getCachePathAsync(savedAs(id))),
  );
  return ids.flatMap((id, index) => {
    const path = paths[index];
    return path ? [{ id, thumbnailUrl: path }] : [];
  });
});

/**
 * Where to show a cover in a list from: the copy on the phone, or a link if there
 * is none yet. All the covers on a screen ask for their links in one request.
 * Give what uses this the ID of the cover as its `key`.
 */
export function useSavedCover({ id }: Cover) {
  const queryClient = useQueryClient();
  const savedKey = ['saved-cover', id];
  const saved = useQuery({
    queryKey: savedKey,
    queryFn: async () => (await findSavedCover(id)) !== null,
    // Needs no connection, and only changes here.
    networkMode: 'always',
    staleTime: Infinity,
  });
  const link = useQuery({
    queryKey: ['small-cover-link', id],
    queryFn: () => getSmallCoverLink(id),
    enabled: saved.data === false,
    staleTime: LINKS_FRESH,
    // It is of no use after this.
    gcTime: LINKS_FRESH,
  });
  // Stays once it is shown. Changing it would only make it fade in again.
  const [shown, setShown] = useState<ReturnType<typeof toSavedSource>>();
  const [failedUri, setFailedUri] = useState<string>();

  const url = link.data ?? undefined;
  const source =
    shown ??
    (saved.data || url
      ? toSavedSource(id, savedAs(id), saved.data ? undefined : url, apiUrl)
      : undefined);
  return {
    source,
    /** There is none, or it cannot be loaded for now. */
    isMissing:
      (!source && (link.isError || link.isPaused || link.data === null)) ||
      (source !== undefined && source.uri === failedUri),
    onLoad() {
      setShown(source);
      queryClient.setQueryData(savedKey, true);
    },
    onError() {
      // The phone has deleted its copy since, to save space.
      if (saved.data) return queryClient.setQueryData(savedKey, false);
      setFailedUri(source?.uri);
      refreshLinks(link);
    },
  };
}

export const useMoveCover = (kind: CoverItemType) =>
  useCoverChange(
    kind,
    { verb: 'update', item: 'cover', property: 'position' },
    ({ id, position }: Pick<Cover, 'id' | 'position'>) =>
      moveCover(id, position),
  );

export const useRemoveCover = (kind: CoverItemType) =>
  useCoverChange(kind, { verb: 'remove', item: 'cover' }, removeCover);

function useCoverChange<Input>(
  kind: CoverItemType,
  change: Change,
  run: (input: Input) => Promise<unknown>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [`${kind}s`] }),
    onError: (error) => showFailure(change, error),
  });
}
