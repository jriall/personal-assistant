import type { Task } from '@personal-assistant/api-client';
import {
  formatDate,
  isOverdue,
  priorityColors,
  priorityLabels,
  statusColors,
  statusLabels,
} from '@personal-assistant/shared';
import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  CircleCheckIcon,
  CircleIcon,
  CircleXIcon,
  FolderIcon,
  LayersIcon,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import Swipeable, {
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';
import { Pill } from '@/components/pill';
import { Text } from '@/components/ui/text';
import { useTaskChange } from '@/hooks/use-task-change';
import {
  archiveOrRestore,
  toggleDone,
  type TaskChange,
} from '@/lib/task-changes';
import { colors } from '@/lib/theme';
import { cn } from '@/lib/utils';

export function TaskRow({
  task,
  project,
  area,
  today,
}: {
  task: Task;
  /** The names of the task's project and area. */
  project: string | null;
  area: string | null;
  today: string;
}) {
  const { mutate, isPending } = useTaskChange();
  const router = useRouter();
  const swipeable = useRef<SwipeableMethods>(null);
  // What the circle shows while a tap on it is being saved.
  const [pendingDone, setPendingDone] = useState<boolean | null>(null);

  const isArchived = task.archivedAt !== null;
  const isFinished = task.completedAt !== null;
  const isDone = pendingDone ?? isFinished;
  const overdue = isOverdue(task, today);
  const due = task.dueDate && formatDate(task.dueDate);
  // Undefined for a value added to the API after this app was built.
  const status: string | undefined = statusLabels[task.status];
  const priority: string | undefined =
    task.priority === null ? undefined : priorityLabels[task.priority];

  const start = (change: TaskChange) =>
    mutate(change, {
      // Unless the task has left the list, the row returns to normal.
      onSettled: () => {
        setPendingDone(null);
        swipeable.current?.close();
      },
    });

  const archiveLabel = isArchived ? 'Restore' : 'Archive';
  const archive = () => {
    if (!isPending) start(archiveOrRestore(task));
  };

  const Circle = !isDone
    ? CircleIcon
    : task.status === 'not_doing'
      ? CircleXIcon
      : CircleCheckIcon;

  return (
    <Swipeable
      ref={swipeable}
      enabled={!isPending}
      overshootRight={false}
      rightThreshold={96}
      renderRightActions={() => (
        <SwipeBackground isArchived={isArchived} label={archiveLabel} />
      )}
      onSwipeableWillOpen={archive}
    >
      <View className="flex-row border-b border-border bg-background pr-4">
        <Pressable
          role="checkbox"
          aria-checked={isDone}
          accessibilityLabel={`Done: ${task.title}`}
          disabled={isPending}
          className="min-h-14 w-14 items-center pt-4"
          onPress={() => {
            setPendingDone(!isFinished);
            start(toggleDone(task));
          }}
        >
          <Circle
            size={24}
            color={isDone ? colors.green : colors.mutedForeground}
          />
        </Pressable>
        <Pressable
          role="button"
          accessibilityLabel={[
            task.title,
            status,
            priority && `${priority} priority`,
            due && `due ${due}`,
            overdue && 'overdue',
            project && `project ${project}`,
            area && `area ${area}`,
          ]
            .filter(Boolean)
            .join(', ')}
          // Swiping is not possible with a screen reader.
          accessibilityActions={[{ name: 'archive', label: archiveLabel }]}
          onAccessibilityAction={archive}
          onPress={() =>
            router.navigate({
              pathname: '/tasks/[id]',
              params: { id: task.id },
            })
          }
          className="flex-1 gap-1.5 py-4"
        >
          <Text className="font-medium">{task.title}</Text>
          <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1.5">
            {status && (
              <Pill color={statusColors[task.status]} label={status} />
            )}
            {task.priority && priority && (
              <Pill color={priorityColors[task.priority]} label={priority} />
            )}
            {due && (
              <Text
                className={cn(
                  'text-sm text-muted-foreground',
                  overdue && 'text-destructive',
                )}
              >
                {due}
                {overdue && (
                  <Text className="text-sm font-medium text-destructive">
                    {' '}
                    Overdue
                  </Text>
                )}
              </Text>
            )}
            {project && <Place icon={FolderIcon} name={project} />}
            {area && <Place icon={LayersIcon} name={area} />}
          </View>
        </Pressable>
      </View>
    </Swipeable>
  );
}

const Place = ({
  icon: Icon,
  name,
}: {
  icon: typeof FolderIcon;
  name: string;
}) => (
  <View className="max-w-full flex-row items-center gap-1">
    <Icon size={14} color={colors.mutedForeground} />
    <Text numberOfLines={1} className="shrink text-sm text-muted-foreground">
      {name}
    </Text>
  </View>
);

/** Shows through as the row is swiped away. */
function SwipeBackground({
  isArchived,
  label,
}: {
  isArchived: boolean;
  label: string;
}) {
  const Icon = isArchived ? ArchiveRestoreIcon : ArchiveIcon;
  return (
    <View
      // The row has an action with the same name.
      importantForAccessibility="no-hide-descendants"
      className={cn(
        'flex-1 flex-row items-center justify-end gap-2 px-6',
        isArchived ? 'bg-ring' : 'bg-destructive',
      )}
    >
      <Text className="font-medium text-card">{label}</Text>
      <Icon size={20} color={colors.card} />
    </View>
  );
}
