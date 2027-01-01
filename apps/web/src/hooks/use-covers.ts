import type { Cover, CoverItemType } from '@personal-assistant/api-client';
import { batchCoverLinks, checkImageFile } from '@personal-assistant/shared';
import { useQuery } from '@tanstack/react-query';
import { useChange } from '@/hooks/use-change';
import { LINKS_FRESH, refreshLinks } from '@/hooks/use-images';
import { useUploads } from '@/hooks/use-uploads';
import {
  addCover,
  getCoverLink,
  getSmallCoverLinks,
  moveCover,
  removeCover,
} from '@/lib/api';

/** Adding one replaces any other. */
export const useCoverUploads = (kind: CoverItemType, itemId: string) =>
  useUploads(kind, 'cover', async (id, file) => {
    checkImageFile(file);
    await addCover(kind, itemId, id, file);
  });

/** Links to both copies of a cover, which are only ever kept in memory. */
export function useCoverLink(cover: Cover | null) {
  const query = useQuery({
    queryKey: ['cover-link', cover?.id],
    queryFn: () => getCoverLink(cover?.id ?? ''),
    enabled: cover !== null,
    staleTime: LINKS_FRESH,
    // It is already on the page, and a new link would download it again.
    refetchOnWindowFocus: false,
  });
  return { query, refresh: () => refreshLinks(query) };
}

const getSmallCoverLink = batchCoverLinks(getSmallCoverLinks);

/**
 * A link to the smaller copy of a cover in a list. All the covers on a page share
 * one request. Null for one that is no longer there.
 */
export function useSmallCoverLink(cover: Cover | null) {
  const query = useQuery({
    queryKey: ['small-cover-link', cover?.id],
    queryFn: () => getSmallCoverLink(cover?.id ?? ''),
    enabled: cover !== null,
    staleTime: LINKS_FRESH,
    // As above.
    refetchOnWindowFocus: false,
  });
  return { query, refresh: () => refreshLinks(query) };
}

export const useMoveCover = (kind: CoverItemType) =>
  useChange(
    { verb: 'update', item: 'cover', property: 'position' },
    [`${kind}s`],
    ({ id, position }: Pick<Cover, 'id' | 'position'>) =>
      moveCover(id, position),
  );

export const useRemoveCover = (kind: CoverItemType) =>
  useChange({ verb: 'remove', item: 'cover' }, [`${kind}s`], removeCover);
