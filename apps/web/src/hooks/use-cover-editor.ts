import type { Cover, CoverItemType } from '@personal-assistant/api-client';
import { checkImageFile } from '@personal-assistant/shared';
import { useRef, useState } from 'react';
import {
  useCoverUploads,
  useMoveCover,
  useRemoveCover,
} from '@/hooks/use-covers';

type Question =
  { kind: 'remove'; id: string } | { kind: 'replace'; file: File };

export type CoverEditor = ReturnType<typeof useCoverEditor>;

/**
 * Adds, replaces, moves and removes the cover of an item. `Cover` shows it, and
 * `AddCoverButton` goes wherever the page has room for it.
 */
export function useCoverEditor(
  kind: CoverItemType,
  { id, cover }: { id: string; cover: Cover | null },
) {
  const uploads = useCoverUploads(kind, id);
  const removal = useRemoveCover(kind);
  const move = useMoveCover(kind);
  /** Where it has been moved to, until that is saved. */
  const [moved, setMoved] = useState<number | null>(null);
  // Kept while the question closes, so that its words do not change.
  const [question, setQuestion] = useState<Question>();
  const [isAsking, setIsAsking] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const addButtonRef = useRef<HTMLButtonElement>(null);

  const isAdding = uploads.waiting.length > 0;
  const savedPosition =
    move.isPending && move.variables.id === cover?.id
      ? move.variables.position
      : (cover?.position ?? 50);

  const ask = (next: Question) => {
    setQuestion(next);
    setIsAsking(true);
  };
  function add(file: File) {
    // Choosing another file is instead of trying the last one again.
    uploads.failed.forEach((upload) => uploads.remove(upload.id));
    uploads.add([file]);
  }

  return {
    cover,
    uploads,
    isAdding,
    inputRef,
    addButtonRef,
    openFiles: () => {
      if (!isAdding) inputRef.current?.click();
    },
    choose(file: File) {
      // One that cannot be used replaces nothing, so there is no question.
      if (cover && canUse(file)) ask({ kind: 'replace', file });
      else add(file);
    },
    remove() {
      if (cover && !isAdding) ask({ kind: 'remove', id: cover.id });
    },

    position: moved ?? savedPosition,
    isMoving: moved !== null,
    startMoving() {
      if (!isAdding) setMoved(savedPosition);
    },
    moveTo: setMoved,
    savePosition() {
      if (!cover || moved === null) return;
      const position = Math.round(moved);
      if (position !== savedPosition) move.mutate({ id: cover.id, position });
    },
    stopMoving: () => setMoved(null),

    question: question?.kind ?? 'remove',
    isAsking,
    setIsAsking,
    isRemoving: removal.isPending,
    confirm() {
      if (question?.kind === 'replace') {
        add(question.file);
        setIsAsking(false);
      } else if (question && !removal.isPending) {
        removal.mutate(question.id, { onSuccess: () => setIsAsking(false) });
      }
    },
  };
}

function canUse(file: File) {
  try {
    checkImageFile(file);
    return true;
  } catch {
    return false;
  }
}
