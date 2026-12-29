import type { Task } from '@personal-assistant/api-client';
import { newRepeat, toSchedule } from '@personal-assistant/shared';
import { randomUUID } from 'expo-crypto';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Keyboard, View } from 'react-native';
import { DetailsPlaceholder } from '@/components/details';
import { FormScreen } from '@/components/form-screen';
import {
  OftenField,
  RepeatFields,
  RepeatPreview,
} from '@/components/repeat-fields';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useItemChange } from '@/hooks/use-item-change';
import { useLeaveForm } from '@/hooks/use-leave-form';
import { useTask } from '@/hooks/use-task';
import { createRecurring } from '@/lib/recurring-task-changes';

export function RepeatTaskScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const task = useTask(id);
  return task.data ? (
    <RepeatForm key={id} task={task.data} />
  ) : (
    <DetailsPlaceholder kind="task" queries={[task]} />
  );
}

/** Makes an existing task the first one of a recurring task, then goes back. */
function RepeatForm({ task }: { task: Task }) {
  const { mutate, isPending, isSuccess } = useItemChange();
  // Kept while the form is open, so that trying again cannot create two.
  const [id] = useState(randomUUID);
  const [repeat, setRepeat] = useState(() => newRepeat('week', task.dueDate));
  const [showsMissing, setShowsMissing] = useState(false);
  const schedule = toSchedule(repeat);
  useLeaveForm({ item: 'recurring task', hasText: false, isSaved: isSuccess });

  function submit() {
    // It would cover a message about a failure.
    Keyboard.dismiss();
    if (schedule) mutate(createRecurring({ id, taskId: task.id, schedule }));
    else setShowsMissing(true);
  }

  return (
    <FormScreen>
      <View className="gap-1">
        <Text className="font-medium">{task.title}</Text>
        <Text className="text-sm text-muted-foreground">
          {task.action === 'waiting'
            ? 'It stays in Waiting, and later ones start in Scheduled.'
            : 'It moves to Scheduled, due on the first date.'}
        </Text>
      </View>
      <View>
        <OftenField value={repeat} onChange={setRepeat} />
        <RepeatFields
          value={repeat}
          showsMissing={showsMissing}
          onChange={setRepeat}
        />
      </View>
      {schedule && <RepeatPreview schedule={schedule} query={schedule} />}
      <Button disabled={isPending || isSuccess} onPress={submit}>
        <Text>{isPending ? 'Saving…' : 'Repeat'}</Text>
      </Button>
    </FormScreen>
  );
}
