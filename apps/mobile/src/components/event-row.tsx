import {
  calendarOwner,
  type EventRow as Event,
} from '@personal-assistant/shared';
import { CalendarIcon } from 'lucide-react-native';
import { View } from 'react-native';
import { HomeRowIcon } from '@/components/home-row';
import { Text } from '@/components/ui/text';
import { colors } from '@/lib/theme';

/**
 * An event in the calendar. The colour of its icon says whose calendar it is in,
 * and its label says it in words.
 */
export function EventRow({
  event: { time, title, location, until, isOwn },
}: {
  event: Omit<Event, 'location'> & Partial<Pick<Event, 'location'>>;
}) {
  const notes = [until, location].filter((note) => !!note);
  return (
    <View
      accessible
      accessibilityLabel={[calendarOwner(isOwn), time, title, ...notes].join(
        ', ',
      )}
      className="flex-row pr-4"
    >
      <HomeRowIcon>
        <CalendarIcon
          size={24}
          color={isOwn ? colors.calendarOwn : colors.calendarShared}
        />
      </HomeRowIcon>
      <View className="flex-1 py-3">
        <Text>{title}</Text>
        {notes.length > 0 && (
          <Text className="text-sm text-muted-foreground">
            {notes.join(' · ')}
          </Text>
        )}
      </View>
      <Text className="py-3 pl-3 text-muted-foreground">{time}</Text>
    </View>
  );
}
