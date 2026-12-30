import { priorityLabels, taskDue } from '@personal-assistant/shared';
import {
  CircleAlertIcon,
  CloudCheckIcon,
  CloudUploadIcon,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { DueDate } from '@/components/due-date';
import { ListRow } from '@/components/list-row';
import { descriptionLabel, RowTitle } from '@/components/row-title';
import { RowPressable } from '@/components/ui/row-pressable';
import { Text } from '@/components/ui/text';
import { useToday } from '@/hooks/use-today';
import { colors } from '@/lib/theme';
import { cn } from '@/lib/utils';
import type { WaitingTask } from '@/lib/waiting-tasks';

/**
 * New tasks that the lists do not have yet, for the top of a list. Only one that
 * was refused can be opened. An earlier attempt to send any other may have
 * worked without the app knowing, so a change to it here could be lost.
 */
export const WaitingTaskRows = ({ tasks }: { tasks: WaitingTask[] }) =>
  tasks.map((waiting) => (
    <ListRow key={waiting.task.id} isNew={false} canSlide>
      <WaitingTaskRow waiting={waiting} />
    </ListRow>
  ));

function WaitingTaskRow({
  waiting: { task, refusal, isUploaded },
}: {
  waiting: WaitingTask;
}) {
  const router = useRouter();
  const isFinished = ['done', 'not_doing'].includes(task.status);
  const due = taskDue(
    {
      dueDate: task.dueDate,
      completedAt: isFinished ? '' : null,
      archivedAt: null,
    },
    useToday(),
  );
  const priority = task.priority && priorityLabels[task.priority];
  const [state, Icon] = refusal
    ? [`Couldn't upload. ${refusal}`, CircleAlertIcon]
    : isUploaded
      ? ['Uploaded', CloudCheckIcon]
      : ['Waiting to upload', CloudUploadIcon];
  const label = [
    task.title,
    state,
    priority && `${priority} priority`,
    due && `due ${due.spokenLabel}`,
    descriptionLabel(task.description),
  ]
    .filter(Boolean)
    .join(', ');
  const className = 'flex-row border-b border-border bg-background pr-4';
  const content = (
    <>
      {/* Where other tasks have their circle. */}
      <View className="h-10 w-14 items-center justify-center">
        <Icon
          size={24}
          color={refusal ? colors.destructive : colors.mutedForeground}
        />
      </View>
      <View className="flex-1 pt-2">
        <RowTitle title={task.title} description={task.description} />
        <View className="min-h-10 flex-row flex-wrap items-center gap-x-3">
          {due && <DueDate due={due} />}
          {priority && (
            <Text className="text-sm text-muted-foreground">{priority}</Text>
          )}
          <Text
            className={cn(
              'text-sm',
              refusal ? 'text-destructive' : 'text-muted-foreground',
            )}
          >
            {state}
          </Text>
        </View>
      </View>
    </>
  );
  return refusal ? (
    <RowPressable
      accessibilityLabel={label}
      accessibilityHint="Opens it to change or discard"
      className={className}
      onPress={() =>
        router.navigate({
          pathname: '/tasks/new',
          params: { waitingId: task.id },
        })
      }
    >
      {content}
    </RowPressable>
  ) : (
    <View accessible accessibilityLabel={label} className={className}>
      {content}
    </View>
  );
}
