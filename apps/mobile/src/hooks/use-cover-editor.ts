import type { Cover, CoverItemType } from '@personal-assistant/api-client';
import { useMutation } from '@tanstack/react-query';
import { useNetworkState } from 'expo-network';
import { useState } from 'react';
import {
  useCoverUploads,
  useMoveCover,
  useRemoveCover,
} from '@/hooks/use-cover';
import {
  pickImages,
  type ChosenImage,
  type ImageSource,
} from '@/lib/image-files';
import { deleteFile } from '@/lib/temporary-files';
import { showFailure } from '@/lib/toast';

type Question =
  | { kind: 'remove'; id: string }
  | {
      kind: 'replace';
      replace: () => void;
      /** Tidies up when the answer is no. */
      onCancel?: () => void;
    };

export type CoverEditor = ReturnType<typeof useCoverEditor>;

/**
 * Adds, replaces, moves and removes the cover of an item. `Cover` shows it, and
 * `AddCoverButton` goes in the header of its page.
 */
export function useCoverEditor(
  kind: CoverItemType,
  { id, cover }: { id: string; cover: Cover | null },
  {
    asksFirst = true,
    sheet,
  }: {
    /** Off for a cover that can be found again. */
    asksFirst?: boolean;
    /** From `useState`, if something else depends on whether it is open. */
    sheet?: [boolean, (isOpen: boolean) => void];
  } = {},
) {
  const uploads = useCoverUploads(kind, id);
  const removal = useRemoveCover(kind);
  const move = useMoveCover(kind);
  const ownSheet = useState(false);
  const [isSheetOpen, setIsSheetOpen] = sheet ?? ownSheet;
  /** Where it has been moved to, until that is saved. */
  const [moved, setMoved] = useState<number | null>(null);
  // Kept while the question fades out, so that its words do not change.
  const [question, setQuestion] = useState<Question>();
  const [isAsking, setIsAsking] = useState(false);
  // Unknown for a moment at first.
  const isOffline = useNetworkState().isConnected === false;

  const ask = (next: Question) => {
    setQuestion(next);
    setIsAsking(true);
  };
  function add(file: ChosenImage) {
    // Choosing another photo is instead of trying the last one again.
    uploads.failed.forEach(uploads.remove);
    uploads.add([file]);
  }
  function replace(replace: () => void, onCancel?: () => void) {
    if (!cover || !asksFirst) return replace();
    // Two open at once would be easy to get lost in.
    setIsSheetOpen(false);
    ask({ kind: 'replace', replace, onCancel });
  }
  const picking = useMutation({
    mutationFn: (source: ImageSource) => pickImages(source, 1),
    onSuccess: ([file]) => {
      if (!file) return;
      replace(
        () => add(file),
        () => deleteFile(file.uri),
      );
    },
    onError: (error) => showFailure({ verb: 'add', item: 'cover' }, error),
  });

  const isAdding = uploads.waiting.length > 0;
  const savedPosition =
    move.isPending && move.variables.id === cover?.id
      ? move.variables.position
      : (cover?.position ?? 50);

  return {
    cover,
    uploads,
    isAdding,
    isOffline,
    cannotChange:
      isOffline || isAdding || picking.isPending || removal.isPending,

    /** The sheet with what can be done. */
    isSheetOpen,
    openSheet: () => setIsSheetOpen(true),
    closeSheet: () => setIsSheetOpen(false),
    pick(source: ImageSource) {
      setIsSheetOpen(false);
      picking.mutate(source);
    },
    remove() {
      setIsSheetOpen(false);
      if (!cover) return;
      if (asksFirst) ask({ kind: 'remove', id: cover.id });
      else removal.mutate(cover.id);
    },
    /** Runs this, after asking if that would lose the cover there is. */
    replace: (run: () => void) => replace(run),

    position: moved ?? savedPosition,
    isMoving: moved !== null,
    startMoving() {
      setIsSheetOpen(false);
      setMoved(savedPosition);
    },
    moveTo: setMoved,
    savePosition() {
      if (!cover || moved === null) return;
      const position = Math.round(moved);
      setMoved(null);
      if (position !== savedPosition) move.mutate({ id: cover.id, position });
    },
    stopMoving: () => setMoved(null),

    question: question?.kind ?? 'remove',
    isAsking,
    cancel() {
      setIsAsking(false);
      if (question?.kind === 'replace') question.onCancel?.();
    },
    confirm() {
      setIsAsking(false);
      if (question?.kind === 'replace') question.replace();
      else if (question) removal.mutate(question.id);
    },
  };
}
