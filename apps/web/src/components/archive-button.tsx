import type { UseMutationResult } from '@tanstack/react-query';
import { ArchiveIcon, ArchiveRestoreIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** One button for both, so that it keeps focus when it changes. */
export function ArchiveButton({
  name,
  isArchived,
  change,
  isIcon,
}: {
  name: string;
  isArchived: boolean;
  /** Archives or restores the item. */
  change: UseMutationResult<unknown, Error, void>;
  isIcon?: boolean;
}) {
  const label = isArchived ? 'Restore' : 'Archive';
  return (
    <Button
      variant={isIcon ? 'ghost' : 'outline'}
      size={isIcon ? 'icon' : 'default'}
      aria-label={isIcon ? `${label} ${name}` : undefined}
      title={isIcon ? label : undefined}
      // Disabling it would lose keyboard focus.
      aria-disabled={change.isPending}
      onClick={() => !change.isPending && change.mutate()}
    >
      {isArchived ? <ArchiveRestoreIcon /> : <ArchiveIcon />}
      {!isIcon && label}
    </Button>
  );
}
