import { ArchiveIcon, ArchiveRestoreIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * One button for both, so that it keeps focus when it changes. It is not red,
 * because nothing is lost.
 */
export function ArchiveButton({
  name,
  isArchived,
  change,
  isIcon,
}: {
  name: string;
  isArchived: boolean;
  /** Archives or restores the item. */
  change: { isPending: boolean; mutate: () => void };
  isIcon?: boolean;
}) {
  const label = isArchived ? 'Restore' : 'Archive';
  return (
    <Button
      variant={isIcon ? 'ghost' : 'outline'}
      size={isIcon ? 'icon' : 'default'}
      className={isIcon ? 'text-muted-foreground' : undefined}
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
