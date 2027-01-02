import { errorMessage } from '@personal-assistant/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Linking, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import {
  getPushState,
  isPushAvailable,
  sendPushTest,
  turnOffPush,
  turnOnPush,
} from '@/lib/push';

const stateKey = ['push-state'];

/** Turns push notifications on or off for this phone. */
export const PushSetting = () => (isPushAvailable() ? <Setting /> : null);

function Setting() {
  const queryClient = useQueryClient();
  // Checked again on returning to the app, because it is in Android's settings.
  const { data: state } = useQuery({
    queryKey: stateKey,
    queryFn: getPushState,
  });
  const onSettled = () => queryClient.invalidateQueries({ queryKey: stateKey });
  const turnOn = useMutation({ mutationFn: turnOnPush, onSettled });
  const turnOff = useMutation({ mutationFn: turnOffPush, onSettled });
  const test = useMutation({ mutationFn: sendPushTest });
  if (!state) return null;

  const isPending = turnOn.isPending || turnOff.isPending || test.isPending;
  const error = turnOn.error ?? turnOff.error ?? test.error;
  const isBlocked = !state.isAllowed && (state.isOn || turnOn.data === false);
  /** Forgets what the others said. */
  const run = (change: { mutate: () => void }) => {
    for (const { reset } of [turnOn, turnOff, test]) reset();
    change.mutate();
  };
  return (
    <View className="gap-3">
      <View className="gap-1">
        <Text role="heading" className="font-medium">
          Notifications
        </Text>
        <Text className="text-muted-foreground">
          A reminder at 9 pm every day that any habits are still to do.
        </Text>
      </View>
      {isBlocked && (
        <>
          <Text role="alert" className="text-destructive">
            Android does not allow this app to show notifications.
          </Text>
          <Button
            variant="secondary"
            className="self-start"
            onPress={() => void Linking.openSettings()}
          >
            <Text>Open Android’s settings</Text>
          </Button>
        </>
      )}
      {error && (
        <Text role="alert" className="text-destructive">
          {errorMessage(error)}
        </Text>
      )}
      {test.data && (
        <Text role="alert" className="text-muted-foreground">
          {test.data.status === 'sent'
            ? 'Sent. It should arrive in a few seconds.'
            : 'Google did not accept the test. Please try again later.'}
        </Text>
      )}
      <View className="flex-row flex-wrap gap-3">
        {state.isOn ? (
          <>
            {state.isAllowed && (
              <Button
                variant="secondary"
                disabled={isPending}
                onPress={() => run(test)}
              >
                <Text>{test.isPending ? 'Sending…' : 'Send a test'}</Text>
              </Button>
            )}
            <Button
              variant="secondary"
              disabled={isPending}
              onPress={() => run(turnOff)}
            >
              <Text>Turn off notifications</Text>
            </Button>
          </>
        ) : (
          <Button
            variant="secondary"
            disabled={isPending}
            onPress={() => run(turnOn)}
          >
            <Text>Turn on notifications</Text>
          </Button>
        )}
      </View>
    </View>
  );
}
