import type { RecurringTask } from '@personal-assistant/api-client';
import {
  actionColors,
  actionLabels,
  describeSchedule,
  formatDate,
  fromDate,
  isUpcomingOverdue,
  upcomingDate,
} from '@personal-assistant/shared';
import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { DueDate } from '@/components/due-date';
import { Pill } from '@/components/pill';
import { descriptionLabel, RowTitle } from '@/components/row-title';
import { Text } from '@/components/ui/text';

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
  const isOverdue = upcoming !== null && isUpcomingOverdue(upcoming, today);
  const next = upcoming && upcomingDate(upcoming);
  // Undefined for an action added to the API after this app was built.
  const action: string | undefined = upcoming
    ? actionLabels[upcoming.action]
    : undefined;
  // One that was paused when it stopped is only shown as stopped.
  const isPaused = pausedAt !== null && archivedAt === null;
  const stoppedOn = archivedAt && formatDate(fromDate(new Date(archivedAt)));
  const lastDone = lastDoneOn && `Last done ${formatDate(lastDoneOn)}`;
  return (
    <Pressable
      role="button"
      accessibilityLabel={[
        title,
        schedule,
        isPaused && 'paused',
        stoppedOn && `stopped ${stoppedOn}`,
        next && `next due ${formatDate(next)}`,
        isOverdue && 'overdue',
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
        {next && <DueDate date={next} isOverdue={isOverdue} />}
        {upcoming && action && (
          <Pill color={actionColors[upcoming.action]} label={action} />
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
    </Pressable>
  );
}
