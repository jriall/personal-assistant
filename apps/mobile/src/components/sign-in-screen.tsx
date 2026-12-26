import { errorMessage } from '@personal-assistant/shared';
import { useMutation } from '@tanstack/react-query';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { signIn } from '@/lib/api';

export function SignInScreen() {
  const { mutate, isPending, error } = useMutation({ mutationFn: signIn });
  return (
    <View className="flex-1 justify-center gap-6 bg-background p-6">
      <StatusBar style="dark" />
      <View className="gap-1">
        <Text role="heading" className="text-center text-xl font-semibold">
          Personal assistant
        </Text>
        <Text className="text-center text-muted-foreground">
          Sign in to continue.
        </Text>
      </View>
      {error && (
        <Text role="alert" className="text-center text-destructive">
          {errorMessage(error)}
        </Text>
      )}
      <Button disabled={isPending} onPress={() => mutate()}>
        <Text>{isPending ? 'Signing in…' : 'Sign in with Google'}</Text>
      </Button>
    </View>
  );
}
