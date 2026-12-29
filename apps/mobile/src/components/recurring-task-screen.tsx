import type { RecurringTask, Task } from '@personal-assistant/api-client';
import {
  actionColors,
  actionLabels,
  daysAway,
  describeSchedule,
  formatDate,
  statusColors,
  statusLabels,
  upcomingDue,
} from '@personal-assistant/shared';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronRightIcon, PencilIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { DetailsPlaceholder, Times } from '@/components/details';
import { FullDueDate } from '@/components/due-date';
import { FormScreen } from '@/components/form-screen';
import { HeaderButton } from '@/components/header-buttons';
import { ItemSection } from '@/components/item-section';
import { Pill } from '@/components/pill';
import {
  RecurringTaskMenu,
  StartAgain,
} from '@/components/recurring-task-buttons';
import { RefreshError } from '@/components/refresh-error';
import { Text } from '@/components/ui/text';
import { usePagedList } from '@/hooks/use-paged-list';
import { useRecurringTask } from '@/hooks/use-recurring-task';
import { useToday } from '@/hooks/use-today';
import { taskPages } from '@/lib/api';
import { isFromThisRun } from '@/lib/saved-lists';
import { colors } from '@/lib/theme';

/** A recurring task, with its upcoming task and what has been finished. */
export function RecurringTaskScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useRecurringTask(id);
  return query.data ? (
    <Details
      key={id}
      recurring={query.data}
      canEdit={isFromThisRun(query.dataUpdatedAt)}
      notice={<RefreshError name="this recurring task" queries={[query]} />}
    />
  ) : (
    <DetailsPlaceholder kind="recurring task" queries={[query]} />
  );
}

function Details({
  recurring,
  canEdit,
  notice,
}: {
  recurring: RecurringTask;
  /** False for an old copy, which could replace newer changes. */
  canEdit: boolean;
  notice: ReactNode;
}) {
  const router = useRouter();
  const today = useToday();
  const { id, title, archivedAt, pausedAt, lastDoneOn } = recurring;
  // Always the latest first, so it cannot be sorted.
  const history = usePagedList(
    taskPages({ recurringTaskId: id, status: ['done', 'not_doing'] }),
  );
  return (
    <FormScreen>
      <Stack.Screen
        options={{
          headerRight: () => (
            <View className="flex-row">
              <HeaderButton
                label="Edit"
                icon={PencilIcon}
                disabled={!canEdit}
                onPress={() =>
                  router.navigate({
                    pathname: '/recurring-tasks/[id]/edit',
                    params: { id },
                  })
                }
              />
              <RecurringTaskMenu recurring={recurring} />
            </View>
          ),
        }}
      />
      {notice}
      <View className="gap-2">
        <Text role="heading" className="text-2xl font-semibold">
          {title}
        </Text>
        <Text>{describeSchedule(recurring.schedule)}</Text>
        {(archivedAt ?? pausedAt) && (
          <View className="flex-row items-center gap-3">
            {archivedAt ? (
              <Pill color="grey" label="Stopped" />
            ) : (
              <Pill color="amber" label="Paused" />
            )}
            <StartAgain recurring={recurring} />
          </View>
        )}
        {lastDoneOn && (
          <Text className="text-sm text-muted-foreground">
            {`Last done ${formatDate(lastDoneOn)}, ${daysAway(lastDoneOn, today)}`}
          </Text>
        )}
      </View>
      <View role="region" aria-label="Upcoming task" className="gap-2">
        <Text role="heading" className="text-lg font-semibold">
          Upcoming task
        </Text>
        <Upcoming recurring={recurring} today={today} />
      </View>
      <ItemSection
        item="task"
        title="History"
        list={history}
        empty="Nothing has been finished yet."
      >
        {(task) => <HistoryRow task={task} />}
      </ItemSection>
      {/* Being stopped is shown above, not as archived. */}
      <Times item={{ ...recurring, archivedAt: null }} />
    </FormScreen>
  );
}

function Upcoming({
  recurring: { upcoming, archivedAt },
  today,
}: {
  recurring: RecurringTask;
  today: string;
}) {
  const router = useRouter();
  if (!upcoming) {
    return (
      <Text className="text-muted-foreground">
        {archivedAt
          ? 'There is none, because this has stopped.'
          : 'It is hidden while this is paused.'}
      </Text>
    );
  }
  const due = upcomingDue(upcoming, today);
  // Undefined for an action added to the API after this app was built.
  const action: string | undefined = actionLabels[upcoming.action];
  return (
    <>
      <Pressable
        role="button"
        accessibilityLabel={[
          `Open the upcoming task, due ${due.spokenLabel}`,
          daysAway(due.date, today),
          action,
        ]
          .filter(Boolean)
          .join(', ')}
        className="min-h-14 flex-row items-center gap-3 rounded-lg border border-border bg-card px-4 py-2 active:bg-accent"
        onPress={() =>
          router.navigate({
            pathname: '/tasks/[id]',
            params: { id: upcoming.taskId },
          })
        }
      >
        <View className="flex-1 flex-row flex-wrap items-center gap-x-3 gap-y-1">
          <FullDueDate due={due} />
          {/* What is late already says by how much. */}
          {!due.urgency && (
            <Text className="text-sm text-muted-foreground">
              {daysAway(due.date, today)}
            </Text>
          )}
          {action && (
            <Pill color={actionColors[upcoming.action]} label={action} />
          )}
        </View>
        <ChevronRightIcon size={20} color={colors.mutedForeground} />
      </Pressable>
      {archivedAt && (
        <Text className="text-sm text-muted-foreground">
          This is the last one, because the recurring task has stopped.
        </Text>
      )}
    </>
  );
}

/** One time that the task was done or skipped, which opens when tapped. */
function HistoryRow({ task }: { task: Task }) {
  const router = useRouter();
  // Undefined for a status added to the API after this app was built.
  const status: string | undefined = statusLabels[task.status];
  const finished = task.finishedOn && formatDate(task.finishedOn);
  const scheduled =
    task.recurrence && `Due ${formatDate(task.recurrence.scheduledOn)}`;
  return (
    <Pressable
      role="button"
      accessibilityLabel={[status, finished, scheduled]
        .filter(Boolean)
        .join(', ')}
      className="min-h-12 flex-row flex-wrap items-center gap-x-3 gap-y-1 border-b border-border bg-background px-4 py-2"
      onPress={() =>
        router.navigate({ pathname: '/tasks/[id]', params: { id: task.id } })
      }
    >
      {finished && <Text className="font-medium">{finished}</Text>}
      {status && <Pill color={statusColors[task.status]} label={status} />}
      {scheduled && (
        <Text className="text-sm text-muted-foreground">{scheduled}</Text>
      )}
    </Pressable>
  );
}
