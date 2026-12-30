import type { Habit } from '@personal-assistant/api-client';
import {
  countLabel,
  describeTarget,
  formatStreak,
} from '@personal-assistant/shared';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { AddButton } from '@/components/add-button';
import { HabitHistory } from '@/components/habit-history';
import { HabitTracker } from '@/components/habit-tracker';
import { HabitView } from '@/components/habit-view';
import { ListHeader } from '@/components/list-header';
import { ListRow } from '@/components/list-row';
import { RowPressable } from '@/components/ui/row-pressable';
import { Text } from '@/components/ui/text';
import { ViewContent } from '@/components/view-content';
import { ViewTabs } from '@/components/view-tabs';
import { useLoadedToday } from '@/hooks/use-loaded-today';
import { habitsQuery } from '@/lib/api';

type HabitTab = 'tracker' | 'history' | 'archived';

const tabs: { view: HabitTab; label: string }[] = [
  { view: 'tracker', label: 'Tracker' },
  { view: 'history', label: 'History' },
  { view: 'archived', label: 'Archived' },
];

const views = {
  tracker: HabitTracker,
  history: HabitHistory,
  archived: ArchivedHabits,
};

export function HabitListScreen() {
  const router = useRouter();
  const [view, setView] = useState<HabitTab>('tracker');
  const Content = views[view];
  return (
    <View className="flex-1 bg-background">
      <ListHeader>
        <ViewTabs tabs={tabs} current={view} onChange={setView} />
      </ListHeader>
      <ViewContent tabs={tabs} current={view}>
        <Content />
      </ViewContent>
      <AddButton
        label="New habit"
        onPress={() => router.navigate('/habits/new')}
      />
    </View>
  );
}

function ArchivedHabits() {
  const query = useQuery(habitsQuery);
  const archived = useLoadedToday(query).data?.filter(
    ({ archivedAt }) => archivedAt !== null,
  );
  return (
    <HabitView
      name="your habits"
      queries={[query]}
      isLoaded={archived !== undefined}
      empty={archived?.length === 0 && 'Nothing is archived.'}
    >
      {archived?.map((habit) => (
        <ListRow key={habit.id} isNew={false} canSlide>
          <ArchivedHabit habit={habit} />
        </ListRow>
      ))}
      {archived && (
        <Text className="px-4 py-3 text-sm text-muted-foreground">
          {`${countLabel(archived.length, 'habit')}. Archived habits keep their history and stop counting towards your consistency.`}
        </Text>
      )}
    </HabitView>
  );
}

function ArchivedHabit({ habit }: { habit: Habit }) {
  const router = useRouter();
  const details = `${describeTarget(habit)}. Best streak: ${formatStreak(habit.progress.bestStreak, habit).toLowerCase()}.`;
  return (
    <RowPressable
      accessibilityLabel={`${habit.name}, ${details}`}
      className="min-h-14 justify-center border-b border-border bg-background px-4 py-2"
      onPress={() =>
        router.navigate({ pathname: '/habits/[id]', params: { id: habit.id } })
      }
    >
      <Text className="font-medium">{habit.name}</Text>
      <Text className="text-sm text-muted-foreground">{details}</Text>
    </RowPressable>
  );
}
