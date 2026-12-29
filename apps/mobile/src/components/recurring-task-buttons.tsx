import type { RecurringTask } from '@personal-assistant/api-client';
import {
  ArchiveRestoreIcon,
  EllipsisVerticalIcon,
  PauseIcon,
  PlayIcon,
  SquareIcon,
  type LucideIcon,
} from 'lucide-react-native';
import { useState } from 'react';
import { DateSheet } from '@/components/date-field';
import { HeaderButton } from '@/components/header-buttons';
import { Button } from '@/components/ui/button';
import { Sheet, SheetButton } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { useItemChange } from '@/hooks/use-item-change';
import type { ItemChange } from '@/lib/item-changes';
import {
  pause,
  restoreRecurring,
  resume,
  stop,
} from '@/lib/recurring-task-changes';
import { colors } from '@/lib/theme';

type Props = { recurring: RecurringTask };

/** Resumes one that is paused, or restores one that has stopped. */
export const StartAgain = ({ recurring }: Props) =>
  recurring.archivedAt ? (
    <StartAgainButton
      label="Restore"
      icon={ArchiveRestoreIcon}
      // Still paused once restored, so it asks when it is resumed instead.
      suggestedDate={recurring.pausedAt ? null : recurring.resumesOn}
      toChange={(dueDate) => restoreRecurring(recurring.id, dueDate)}
    />
  ) : (
    recurring.pausedAt && (
      <StartAgainButton
        label="Resume"
        icon={PlayIcon}
        suggestedDate={recurring.resumesOn}
        toChange={(dueDate) => resume(recurring.id, dueDate)}
      />
    )
  );

/** Pause and stop, which are seldom needed, in a menu in the header. */
export function RecurringTaskMenu({ recurring }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const { mutate, isPending } = useItemChange();
  const choose = (change: ItemChange) => () => {
    setIsOpen(false);
    mutate(change);
  };
  if (recurring.archivedAt) return null;
  return (
    <>
      <HeaderButton
        label="More"
        icon={EllipsisVerticalIcon}
        disabled={isPending}
        onPress={() => setIsOpen(true)}
      />
      <Sheet
        title={recurring.title}
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
      >
        {!recurring.pausedAt && (
          <SheetButton
            icon={PauseIcon}
            label="Pause"
            description="Hides the upcoming task until you resume"
            onPress={choose(pause(recurring.id))}
          />
        )}
        <SheetButton
          icon={SquareIcon}
          label="Stop repeating"
          description={
            recurring.upcoming
              ? 'Keeps the upcoming task as the last one'
              : 'No more tasks will appear'
          }
          onPress={choose(stop(recurring.id))}
        />
      </Sheet>
    </>
  );
}

/** Asks when the next task is due, unless no date is needed. */
function StartAgainButton({
  label,
  icon: Icon,
  suggestedDate,
  toChange,
}: {
  label: string;
  icon: LucideIcon;
  suggestedDate: string | null;
  toChange: (dueDate?: string) => ItemChange;
}) {
  const [isAsking, setIsAsking] = useState(false);
  const { mutate, isPending } = useItemChange();
  return (
    <>
      <Button
        variant="secondary"
        disabled={isPending}
        onPress={() => (suggestedDate ? setIsAsking(true) : mutate(toChange()))}
      >
        <Icon size={16} color={colors.foreground} />
        <Text>{label}</Text>
      </Button>
      <DateSheet
        title="When is the next one due?"
        value={null}
        suggestion={suggestedDate ?? undefined}
        isRequired
        isOpen={isAsking}
        onClose={() => setIsAsking(false)}
        onChange={(dueDate) => dueDate && mutate(toChange(dueDate))}
      />
    </>
  );
}
