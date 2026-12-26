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
  CircleCheckIcon,
  CircleIcon,
  CircleXIcon,
  FolderIcon,
  LayersIcon,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import type { SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import { Pill } from '@/components/pill';
import { Place } from '@/components/place';
import { archiveLabel, SwipeRow } from '@/components/swipe-row';
import { Text } from '@/components/ui/text';
import { useItemChange } from '@/hooks/use-item-change';
import { archiveOrRestore, type ItemChange } from '@/lib/item-changes';
import { toggleDone } from '@/lib/task-changes';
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
  const { mutate, isPending } = useItemChange();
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

  const start = (change: ItemChange) =>
    mutate(change, {
      // Unless the task has left the list, the row returns to normal.
      onSettled: () => {
        setPendingDone(null);
        swipeable.current?.close();
      },
    });

  const archive = () => {
    if (!isPending) start(archiveOrRestore('task', task));
  };

  const Circle = !isDone
    ? CircleIcon
    : task.status === 'not_doing'
      ? CircleXIcon
      : CircleCheckIcon;

  return (
    <SwipeRow
      ref={swipeable}
      isArchived={isArchived}
      enabled={!isPending}
      onSwipe={archive}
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
          accessibilityActions={[
            { name: 'archive', label: archiveLabel(isArchived) },
          ]}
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
    </SwipeRow>
  );
}
