import type { Task } from '@personal-assistant/api-client';
import { errorMessage } from '@personal-assistant/shared';
import { ArchiveIcon } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { ArchiveButton } from '@/components/details';
import { HeaderButton } from '@/components/header-buttons';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { useItemChange } from '@/hooks/use-item-change';
import { useRecurringTask } from '@/hooks/use-recurring-task';
import { archiveOrRestore, type ItemChange } from '@/lib/item-changes';
import { describeNextTask } from '@/lib/notices';
import { stopAndArchive } from '@/lib/recurring-task-changes';

/** Archiving the open task of a recurring one asks whether that stops too. */
export function ArchiveTaskButton({ task }: { task: Task }) {
  const [isAsking, setIsAsking] = useState(false);
  const { mutate, isPending } = useItemChange();
  const { recurrence, completedAt } = task;
  if (!recurrence || completedAt) {
    return <ArchiveButton kind="task" item={task} />;
  }
  return (
    <>
      <HeaderButton
        label="Archive"
        icon={ArchiveIcon}
        disabled={isPending}
        onPress={() => setIsAsking(true)}
      />
      <Sheet
        title="Archive this task"
        isOpen={isAsking}
        onClose={() => setIsAsking(false)}
      >
        {isAsking && (
          <ArchiveChoice
            task={task}
            recurringTaskId={recurrence.recurringTaskId}
            onChoose={(change) => {
              setIsAsking(false);
              mutate(change);
            }}
          />
        )}
      </Sheet>
    </>
  );
}

function ArchiveChoice({
  task,
  recurringTaskId,
  onChoose,
}: {
  task: Task;
  recurringTaskId: string;
  onChoose: (change: ItemChange) => void;
}) {
  // Its last task stays open after it stops, and there is then nothing to ask.
  const { data: recurring, error } = useRecurringTask(recurringTaskId);
  const isLast = !!recurring?.archivedAt;
  return (
    <View className="gap-3 px-6 pb-2">
      <Text className="text-muted-foreground">
        {isLast
          ? 'The recurring task has already stopped, so nothing follows this one.'
          : 'This task is archived as Not doing either way. If you skip it, the next one appears as usual.'}
      </Text>
      {error && !recurring && (
        <Text role="alert" className="text-sm text-destructive">
          Could not load the recurring task. {errorMessage(error)}
        </Text>
      )}
      <View className="flex-row flex-wrap gap-2">
        <Button
          size="sm"
          disabled={!recurring}
          onPress={() =>
            onChoose({
              ...archiveOrRestore('task', task),
              followUp: describeNextTask,
            })
          }
        >
          <Text>{isLast ? 'Archive' : 'Skip'}</Text>
        </Button>
        {!isLast && (
          <Button
            variant="secondary"
            disabled={!recurring}
            onPress={() => onChoose(stopAndArchive(recurringTaskId, task))}
          >
            <Text>Stop repeating</Text>
          </Button>
        )}
      </View>
    </View>
  );
}
