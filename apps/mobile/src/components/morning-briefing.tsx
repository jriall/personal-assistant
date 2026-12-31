import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { fadeIn, fadeOut } from '@/lib/motion';

/**
 * What Claude wrote about the day, as plain text. Says nothing when there is none
 * or it failed, because the rest of the page still works.
 */
export function MorningBriefing({
  text,
  isLoading,
}: {
  text: string | null | undefined;
  isLoading: boolean;
}) {
  if (text) {
    return (
      <Animated.View entering={fadeIn}>
        <Text className="text-muted-foreground">{text}</Text>
      </Animated.View>
    );
  }
  if (!isLoading) return null;
  return (
    <Animated.View exiting={fadeOut}>
      {/* As high as four lines, which is usual on a phone. */}
      <View
        accessible
        accessibilityLabel="Loading your morning briefing"
        className="gap-2 py-1"
      >
        <Skeleton className="h-4" />
        <Skeleton className="h-4" />
        <Skeleton className="h-4" />
        <Skeleton className="h-4 w-3/5" />
      </View>
    </Animated.View>
  );
}
