import type { RecurringTask } from '@personal-assistant/api-client';
import {
  ArchiveRestoreIcon,
  PauseIcon,
  PlayIcon,
  SquareIcon,
  type LucideIcon,
} from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { DateSheet } from '@/components/date-field';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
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

/** Pause or resume, and stop. Or restore, for one that has stopped. */
export function RecurringTaskButtons({ recurring }: Props) {
  const { mutate, isPending } = useItemChange();
  if (recurring.archivedAt) {
    return (
      <StartAgainButton
        label="Restore"
        icon={ArchiveRestoreIcon}
        // Still paused once restored, so it asks when it is resumed instead.
        suggestedDate={recurring.pausedAt ? null : recurring.resumesOn}
        toChange={(dueDate) => restoreRecurring(recurring.id, dueDate)}
      />
    );
  }
  return (
    <View className="gap-3">
      {recurring.pausedAt ? (
        <StartAgainButton
          label="Resume"
          icon={PlayIcon}
          suggestedDate={recurring.resumesOn}
          toChange={(dueDate) => resume(recurring.id, dueDate)}
        />
      ) : (
        <Button
          variant="outline"
          disabled={isPending}
          onPress={() => mutate(pause(recurring.id))}
        >
          <PauseIcon size={18} color={colors.foreground} />
          <Text>Pause</Text>
        </Button>
      )}
      <StopButton recurring={recurring} />
    </View>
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
        variant="outline"
        disabled={isPending}
        onPress={() => (suggestedDate ? setIsAsking(true) : mutate(toChange()))}
      >
        <Icon size={18} color={colors.foreground} />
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

function StopButton({ recurring }: Props) {
  const [isAsking, setIsAsking] = useState(false);
  const { mutate, isPending } = useItemChange();
  return (
    <>
      <Button
        variant="outline"
        disabled={isPending}
        onPress={() => setIsAsking(true)}
      >
        <SquareIcon size={18} color={colors.destructive} />
        <Text className="text-destructive">Stop</Text>
      </Button>
      <ConfirmDialog
        title="Stop repeating?"
        description={`${
          recurring.upcoming
            ? 'The upcoming task stays open as the last one, and nothing follows it.'
            : 'No more tasks will appear.'
        } The history is kept, and you can restore it later.`}
        confirmLabel="Stop repeating"
        isOpen={isAsking}
        onClose={() => setIsAsking(false)}
        onConfirm={() => {
          setIsAsking(false);
          mutate(stop(recurring.id));
        }}
      />
    </>
  );
}
