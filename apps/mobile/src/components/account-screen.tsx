import { countLabel, errorMessage } from '@personal-assistant/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';
import { PushSetting } from '@/components/push-setting';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Text } from '@/components/ui/text';
import { currentUserQuery, signOut } from '@/lib/api';
import {
  forgetWaitingTasks,
  getWaitingTasks,
  isUnsent,
  sendWaitingTasks,
  useAllWaitingTasks,
} from '@/lib/waiting-tasks';

export function AccountScreen() {
  const queryClient = useQueryClient();
  const unsent = useAllWaitingTasks().filter(isUnsent);
  const [isAsking, setIsAsking] = useState(false);
  const { mutate, isPending, error } = useMutation({
    mutationFn: async ({ losesTasks }: { losesTasks: boolean }) => {
      if (!losesTasks) {
        await sendWaitingTasks(queryClient);
        if (getWaitingTasks().some(isUnsent)) return setIsAsking(true);
      }
      await signOut();
      forgetWaitingTasks(getWaitingTasks().map(({ task }) => task.id));
    },
  });
  const user = useQuery(currentUserQuery);
  return (
    <View className="flex-1 gap-6 bg-background p-6">
      {user.data ? (
        <View className="gap-1">
          {user.data.name && (
            <Text className="text-lg font-medium">{user.data.name}</Text>
          )}
          <Text className="text-muted-foreground">{user.data.email}</Text>
        </View>
      ) : (
        user.error && (
          <Text role="alert" className="text-destructive">
            Could not load your name and email. {errorMessage(user.error)}
          </Text>
        )
      )}
      <PushSetting />
      {error && (
        <Text role="alert" className="text-destructive">
          {errorMessage(error)}
        </Text>
      )}
      <Button
        variant="secondary"
        className="self-start"
        disabled={isPending}
        onPress={() => mutate({ losesTasks: false })}
      >
        <Text>{isPending ? 'Signing out…' : 'Sign out'}</Text>
      </Button>
      <ConfirmDialog
        title="Sign out and lose tasks?"
        description={`${countLabel(unsent.length, 'task')} could not be uploaded, and will be deleted from this phone.`}
        confirmLabel="Sign out"
        isOpen={isAsking}
        onClose={() => setIsAsking(false)}
        onConfirm={() => {
          setIsAsking(false);
          mutate({ losesTasks: true });
        }}
      />
    </View>
  );
}
