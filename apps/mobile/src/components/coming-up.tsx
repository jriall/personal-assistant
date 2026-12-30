import type { Task } from '@personal-assistant/api-client';
import type { ComingUpDay } from '@personal-assistant/shared';
import { CakeIcon } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { DoneCircle } from '@/components/done-circle';
import { EventRow } from '@/components/event-row';
import { HomeRowIcon } from '@/components/home-row';
import { HomeSection } from '@/components/home-section';
import { ListRow, useSlidesAway } from '@/components/list-row';
import type { TaskFieldValues } from '@/components/task-fields';
import { RowPressable } from '@/components/ui/row-pressable';
import { Text } from '@/components/ui/text';
import { useFieldChanges } from '@/hooks/use-field-changes';
import { fadeOut, slide } from '@/lib/motion';
import { updateWithUndo } from '@/lib/task-changes';
import { colors } from '@/lib/theme';

/** What the next days have in them. */
export function ComingUp({ days }: { days: ComingUpDay[] }) {
  if (days.length === 0) return null;
  return (
    <HomeSection title="Coming up">
      {days.map(({ date, label, birthdays, events, tasks }) => (
        <Animated.View key={date} layout={slide} exiting={fadeOut}>
          <View className="border-b border-border pt-3">
            <Text role="heading" className="px-4 text-sm text-muted-foreground">
              {label}
            </Text>
            {/* These do not open, because their screens are only for changing
                them. */}
            {birthdays.map(({ id, text }) => (
              <View
                key={id}
                accessible
                accessibilityLabel={text}
                className="flex-row pr-4"
              >
                <HomeRowIcon>
                  <CakeIcon size={24} color={colors.mutedForeground} />
                </HomeRowIcon>
                <Text className="flex-1 py-3">{text}</Text>
              </View>
            ))}
            {events.map((event) => (
              <EventRow key={event.id} event={event} />
            ))}
            {tasks.map((task) => (
              <ListRow key={task.id} isNew={false} canSlide>
                <ComingUpTask task={task} />
              </ListRow>
            ))}
          </View>
        </Animated.View>
      ))}
    </HomeSection>
  );
}

/** Its day is above it, so it has only a title. */
function ComingUpTask({ task }: { task: Task }) {
  const router = useRouter();
  const { pending, change } = useFieldChanges<TaskFieldValues>(
    (changes, property, earlier) =>
      updateWithUndo({ ...task, ...earlier }, changes, property),
  );
  const isDone = pending.status === 'done';
  useSlidesAway(isDone);
  return (
    <View className="flex-row bg-background">
      <DoneCircle
        title={task.title}
        state={isDone ? 'done' : 'open'}
        disabled={pending.status !== undefined}
        // Level with the icons of events.
        className="pt-1"
        onPress={() => change({ status: 'done' }, 'status')}
      />
      <RowPressable
        accessibilityLabel={task.title}
        className="min-h-12 flex-1 py-3 pr-4"
        onPress={() =>
          router.navigate({
            pathname: '/tasks/[id]',
            params: { id: task.id },
          })
        }
      >
        <Text>{task.title}</Text>
      </RowPressable>
    </View>
  );
}
