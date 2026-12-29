import { errorMessage } from '@personal-assistant/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { currentUserQuery, signOut } from '@/lib/api';

export function AccountScreen() {
  const { mutate, isPending, error } = useMutation({ mutationFn: signOut });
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
      {error && (
        <Text role="alert" className="text-destructive">
          {errorMessage(error)}
        </Text>
      )}
      <Button
        variant="secondary"
        className="self-start"
        disabled={isPending}
        onPress={() => mutate()}
      >
        <Text>{isPending ? 'Signing out…' : 'Sign out'}</Text>
      </Button>
    </View>
  );
}
