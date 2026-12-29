import type { Task } from '@personal-assistant/api-client';
import { daysAway, formatDate } from '@personal-assistant/shared';
import { SkipForwardIcon, TriangleAlertIcon } from 'lucide-react-native';
import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useItemChange } from '@/hooks/use-item-change';
import { skip } from '@/lib/notices';
import { colors } from '@/lib/theme';

/** What to know before doing the open task of a recurring one, and Skip. */
export function RecurrenceNotes({
  task,
  recurrence: { isCloseToLast, lastDoneOn },
}: {
  task: Task;
  recurrence: NonNullable<Task['recurrence']>;
}) {
  const { mutate, isPending } = useItemChange();
  return (
    <View className="gap-3">
      {lastDoneOn &&
        (isCloseToLast ? (
          <View className="flex-row gap-3 rounded-lg border border-border bg-card px-4 py-3">
            <TriangleAlertIcon size={18} color={colors.foreground} />
            <Text className="flex-1 text-sm">
              {`This is due soon after the last one, which was done ${daysAway(lastDoneOn)}. You can skip it.`}
            </Text>
          </View>
        ) : (
          <Text className="text-sm text-muted-foreground">
            {`Last done ${formatDate(lastDoneOn)}, ${daysAway(lastDoneOn)}`}
          </Text>
        ))}
      <Text className="text-sm text-muted-foreground">
        Changes here affect only this one. To change later ones too, open
        Repeats.
      </Text>
      <Button
        variant="outline"
        disabled={isPending}
        onPress={() => mutate(skip(task.id))}
      >
        <SkipForwardIcon size={18} color={colors.foreground} />
        <Text>Skip this one</Text>
      </Button>
    </View>
  );
}
