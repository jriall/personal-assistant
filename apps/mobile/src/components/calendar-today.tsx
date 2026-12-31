import {
  calendarError,
  type EventRow as Event,
} from '@personal-assistant/shared';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { EventRow } from '@/components/event-row';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { fadeIn } from '@/lib/motion';

export const CalendarToday = ({ events }: { events: Event[] }) =>
  events.length > 0 && (
    <Animated.View entering={fadeIn}>
      {events.map((event) => (
        <View key={event.id} className="border-b border-border">
          <EventRow event={event} />
        </View>
      ))}
    </Animated.View>
  );

/** For when the API works but could not read the calendar. */
export const CalendarError = ({
  isRetrying,
  onRetry,
}: {
  isRetrying: boolean;
  onRetry: () => void;
}) => (
  <View className="items-start gap-3 border-b border-border px-4 py-3">
    <View role="alert">
      <Text className="text-destructive">{calendarError.title}</Text>
      <Text className="text-sm text-muted-foreground">
        {calendarError.message}
      </Text>
    </View>
    <Button variant="secondary" disabled={isRetrying} onPress={onRetry}>
      <Text>Try again</Text>
    </Button>
  </View>
);
