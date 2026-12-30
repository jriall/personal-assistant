import { usePreventRemove, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Keyboard } from 'react-native';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

/**
 * Goes back once an item has been saved. Asks before going back sooner,
 * because that is easy to do by accident on a phone.
 */
export function LeaveForm({
  item,
  hasText,
  isSaved,
  isNew = true,
}: {
  item:
    | 'task'
    | 'recurring task'
    | 'project'
    | 'area'
    | 'book'
    | 'note'
    | 'birthday'
    | 'habit';
  /** True if something typed would be lost. */
  hasText: boolean;
  isSaved: boolean;
  /** False when changing one that already exists. */
  isNew?: boolean;
}) {
  const router = useRouter();
  const [isDiscarded, setIsDiscarded] = useState(false);
  /** Leaves in the way that was stopped, while asking about it. */
  const [leave, setLeave] = useState<(() => void) | null>(null);
  usePreventRemove(hasText && !isSaved && !isDiscarded, ({ repeat }) => {
    // It would cover the dialog.
    Keyboard.dismiss();
    setLeave(() => repeat);
  });
  useEffect(() => {
    if (isSaved) router.back();
  }, [isSaved, router]);
  return (
    <ConfirmDialog
      title={isNew ? `Discard this ${item}?` : 'Discard your changes?'}
      description={
        isNew ? 'It has not been created.' : 'They have not been saved.'
      }
      cancelLabel="Keep editing"
      confirmLabel="Discard"
      isOpen={leave !== null}
      onClose={() => setLeave(null)}
      onConfirm={() => {
        setIsDiscarded(true);
        setLeave(null);
        leave?.();
      }}
    />
  );
}
