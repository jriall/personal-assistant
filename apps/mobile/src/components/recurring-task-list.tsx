import type { ItemView } from '@personal-assistant/api-client';
import { View } from 'react-native';
import { ItemList } from '@/components/item-list';
import { ItemSection } from '@/components/item-section';
import { RecurringTaskRow } from '@/components/recurring-task-row';
import { usePagedList, useSavedList } from '@/hooks/use-paged-list';
import { useToday } from '@/hooks/use-today';
import { recurringTaskPages, recurringTasksQuery } from '@/lib/api';

function useRecurringTasks(view: ItemView) {
  // The copy has both views.
  const saved = useSavedList(recurringTasksQuery);
  return usePagedList(
    recurringTaskPages({ view }),
    saved && {
      ...saved,
      items: saved.items.filter(
        ({ archivedAt }) => (archivedAt === null) === (view === 'active'),
      ),
    },
  );
}

/** Recurring tasks, with those that have stopped below the others. */
export function RecurringTaskList() {
  const today = useToday();
  const active = useRecurringTasks('active');
  const stopped = useRecurringTasks('archived');
  return (
    <ItemList
      item="recurring task"
      list={active}
      empty="Nothing is repeating. Choose Repeat when you add a task."
      onRefresh={stopped.refetch}
      footer={
        stopped.data?.items.length ? (
          <View className="p-4">
            <ItemSection
              item="recurring task"
              title="Stopped"
              list={stopped}
              empty=""
            >
              {(recurring) => (
                <RecurringTaskRow recurring={recurring} today={today} />
              )}
            </ItemSection>
          </View>
        ) : undefined
      }
    >
      {(recurring) => <RecurringTaskRow recurring={recurring} today={today} />}
    </ItemList>
  );
}
