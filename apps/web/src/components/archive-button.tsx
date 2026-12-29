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
      variant={isIcon ? 'ghost' : 'secondary'}
      size={isIcon ? 'icon' : 'default'}
      className={
        isIcon
          ? 'text-muted-foreground'
          : // Only the icon on a phone, to leave room for the title beside it.
            'max-sm:-mr-3 max-sm:min-w-11 max-sm:bg-transparent max-sm:text-muted-foreground max-sm:[&_svg]:size-5'
      }
      aria-label={isIcon ? `${label} ${name}` : undefined}
      title={isIcon ? label : undefined}
      // Disabling it would lose keyboard focus.
      aria-disabled={change.isPending}
      onClick={() => !change.isPending && change.mutate()}
    >
      {isArchived ? <ArchiveRestoreIcon /> : <ArchiveIcon />}
      {!isIcon && <span className="max-sm:sr-only">{label}</span>}
    </Button>
  );
}
