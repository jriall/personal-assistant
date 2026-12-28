import { errorMessage } from '@personal-assistant/shared';
import { useMutation } from '@tanstack/react-query';
import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { signOut } from '@/lib/api';

export function AccountScreen() {
  const { mutate, isPending, error } = useMutation({ mutationFn: signOut });
  return (
    <View className="flex-1 gap-6 bg-background p-6">
      {error && (
        <Text role="alert" className="text-destructive">
          {errorMessage(error)}
        </Text>
      )}
      <Button variant="outline" disabled={isPending} onPress={() => mutate()}>
        <Text>{isPending ? 'Signing out…' : 'Sign out'}</Text>
      </Button>
    </View>
  );
}
