import type { Habit } from '@personal-assistant/api-client';
import { describeHabitToday } from '@personal-assistant/shared';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { HabitRing } from '@/components/habit-ring';
import { HomeSection } from '@/components/home-section';
import { Button } from '@/components/ui/button';
import { RowPressable } from '@/components/ui/row-pressable';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

/**
 * Habits to do once more or open, with what is running out of time noted. They
 * stay in the same places when they are done.
 */
export function HomeHabits({
  habits,
  canRecord,
}: {
  habits: Habit[];
  /** From `useLoadedToday`. */
  canRecord: boolean;
}) {
  const router = useRouter();
  if (habits.length === 0) return null;
  return (
    <HomeSection
      title="Habits"
      link={
        // They have no tab, unlike what else is on the homepage.
        <Button variant="ghost" onPress={() => router.navigate('/habits')}>
          <Text>All habits</Text>
        </Button>
      }
    >
      {habits.map((habit) => (
        <HabitRow key={habit.id} habit={habit} canRecord={canRecord} />
      ))}
    </HomeSection>
  );
}

/** Keeps the space for as many as there were on another day. */
export const HomeHabitsLoading = ({ count }: { count: number }) =>
  count > 0 && (
    <HomeSection title="Habits">
      <View
        accessible
        accessibilityLabel="Loading your habits"
        className="gap-3 p-3"
      >
        {Array.from({ length: count }, (_, index) => (
          <Skeleton key={index} className="h-11" />
        ))}
      </View>
    </HomeSection>
  );

function HabitRow({ habit, canRecord }: { habit: Habit; canRecord: boolean }) {
  const router = useRouter();
  const { isDoneToday, isUrgent, note, progress } = describeHabitToday(habit);
  return (
    <View className="min-h-14 flex-row border-b border-border bg-background pt-1">
      <HabitRing habit={habit} canRecord={canRecord} />
      <RowPressable
        accessibilityLabel={[habit.name, note, progress]
          .filter(Boolean)
          .join(', ')}
        className="flex-1 pt-2 pr-4 pb-2"
        onPress={() =>
          router.navigate({
            pathname: '/habits/[id]',
            params: { id: habit.id },
          })
        }
      >
        <Text className={cn(isDoneToday && 'text-muted-foreground')}>
          {habit.name}
        </Text>
        {(note ?? progress) && (
          <View className="flex-row flex-wrap gap-x-3">
            {note && (
              <Text
                className={cn(
                  'text-sm',
                  isUrgent ? 'text-pill-amber' : 'text-muted-foreground',
                )}
              >
                {note}
              </Text>
            )}
            {progress && (
              <Text className="text-sm text-muted-foreground">{progress}</Text>
            )}
          </View>
        )}
      </RowPressable>
    </View>
  );
}
