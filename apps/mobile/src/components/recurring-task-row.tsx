import type { RecurringTask } from '@personal-assistant/api-client';
import {
  actionColors,
  actionLabels,
  describeSchedule,
  formatDate,
  fromDate,
  upcomingDue,
} from '@personal-assistant/shared';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { DueDate } from '@/components/due-date';
import { OptionLabel } from '@/components/option-sheet';
import { Pill } from '@/components/pill';
import { descriptionLabel, RowTitle } from '@/components/row-title';
import { Text } from '@/components/ui/text';
import { RowPressable } from '@/components/ui/row-pressable';

/** A recurring task, which opens when tapped. It is changed on its screen. */
export function RecurringTaskRow({
  recurring,
  today,
}: {
  recurring: RecurringTask;
  today: string;
}) {
  const router = useRouter();
  const { id, title, description, upcoming, pausedAt, archivedAt, lastDoneOn } =
    recurring;
  const schedule = describeSchedule(recurring.schedule);
  const next = upcoming && upcomingDue(upcoming, today);
  // Undefined for an action added to the API after this app was built.
  const action: string | undefined = upcoming
    ? actionLabels[upcoming.action]
    : undefined;
  // One that was paused when it stopped is only shown as stopped.
  const isPaused = pausedAt !== null && archivedAt === null;
  const stoppedOn = archivedAt && formatDate(fromDate(new Date(archivedAt)));
  const lastDone = lastDoneOn && `Last done ${formatDate(lastDoneOn)}`;
  return (
    <RowPressable
      accessibilityLabel={[
        title,
        schedule,
        isPaused && 'paused',
        stoppedOn && `stopped ${stoppedOn}`,
        next && `next due ${next.spokenLabel}`,
        action,
        lastDone,
        descriptionLabel(description),
      ]
        .filter(Boolean)
        .join(', ')}
      className="min-h-12 justify-center gap-1 border-b border-border bg-background px-4 py-2"
      onPress={() =>
        router.navigate({ pathname: '/recurring-tasks/[id]', params: { id } })
      }
    >
      <RowTitle title={title} description={description} />
      <Text className="text-sm">{schedule}</Text>
      <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
        {isPaused && <Pill color="amber" label="Paused" />}
        {next && <DueDate due={next} />}
        {upcoming && action && (
          <OptionLabel
            option={{
              value: upcoming.action,
              label: action,
              color: actionColors[upcoming.action],
            }}
            // Where each one starts, so any other list is unusual.
            isQuiet={upcoming.action === 'scheduled'}
          />
        )}
        {stoppedOn && (
          <Text className="text-sm text-muted-foreground">
            Stopped {stoppedOn}
          </Text>
        )}
        {lastDone && (
          <Text className="text-sm text-muted-foreground">{lastDone}</Text>
        )}
      </View>
    </RowPressable>
  );
}
