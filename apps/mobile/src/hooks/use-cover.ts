import type { Cover, CoverItemType } from '@personal-assistant/api-client';
import type { Change } from '@personal-assistant/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LINKS_FRESH, refreshLinks, sendSmaller } from '@/hooks/use-images';
import { useUploads } from '@/hooks/use-uploads';
import { addCover, getCoverLink, moveCover, removeCover } from '@/lib/api';
import type { ChosenImage } from '@/lib/image-files';
import { showFailure } from '@/lib/toast';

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
