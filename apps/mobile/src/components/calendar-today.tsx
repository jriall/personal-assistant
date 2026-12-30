import { calendarError, listEventsToday } from '@personal-assistant/shared';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { EventRow } from '@/components/event-row';
import { HomeSection } from '@/components/home-section';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { calendarQuery } from '@/lib/api';
import { fadeIn } from '@/lib/motion';

/** The time, checked often enough for an event to go when it is over. */
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 10_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/**
 * The events that are on today and not yet over. Shows nothing if there are
 * none, or no calendar.
 */
export function CalendarToday() {
  const calendar = useQuery(calendarQuery);
  const now = useNow();
  // Says nothing if the API could not be reached, because the tasks do, and
  // there may be no calendar.
  if (!calendar.data) return null;
  if (calendar.data.status === 'unavailable') {
    return (
      <HomeSection title="Calendar">
        <View className="items-start gap-3 px-4 py-3">
          <View role="alert">
            <Text className="text-destructive">{calendarError.title}</Text>
            <Text className="text-sm text-muted-foreground">
              {calendarError.message}
            </Text>
          </View>
          <Button
            variant="secondary"
            disabled={calendar.isFetching}
            onPress={() => void calendar.refetch()}
          >
            <Text>Try again</Text>
          </Button>
        </View>
      </HomeSection>
    );
  }
  const events = listEventsToday(calendar.data.events, now);
  if (events.length === 0) return null;
  return (
    <Animated.View entering={fadeIn}>
      <HomeSection title="Calendar">
        {events.map((event) => (
          <View key={event.id} className="border-b border-border">
            <EventRow event={event} />
          </View>
        ))}
      </HomeSection>
    </Animated.View>
  );
}
