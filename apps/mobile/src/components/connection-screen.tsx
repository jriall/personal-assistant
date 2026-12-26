import { useQuery } from '@tanstack/react-query';
import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { checkHealth } from '@/lib/api';

/** Shows whether the app can reach the API, until there are tasks to show. */
export function ConnectionScreen() {
  const { isFetching, isSuccess, refetch } = useQuery({
    queryKey: ['health'],
    queryFn: checkHealth,
    retry: false,
  });
  const message = isFetching
    ? 'Connecting…'
    : isSuccess
      ? 'Connected to the API.'
      : "Can't reach the API.";

  return (
    <View className="flex-1 items-center justify-center gap-6 bg-background p-6">
      <Text accessibilityLiveRegion="polite" className="text-lg">
        {message}
      </Text>
      <Button disabled={isFetching} onPress={() => void refetch()}>
        <Text>Check again</Text>
      </Button>
    </View>
  );
}
