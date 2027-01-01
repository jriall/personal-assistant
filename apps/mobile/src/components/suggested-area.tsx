import type { Area } from '@personal-assistant/api-client';
import {
  acceptAreaLabel,
  suggestedAreaLabel,
} from '@personal-assistant/shared';
import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';

/**
 * Offers an area, at the end of the row that names it. The row is already high
 * enough, so nothing moves when it appears.
 */
export const SuggestedArea = ({
  area,
  onAccept,
}: {
  area: Area | undefined;
  onAccept: (area: Area) => void;
}) => (
  // Always there, because screen readers only notice changes inside it.
  <View accessibilityLiveRegion="polite" className="max-w-[65%] shrink">
    {area && (
      <Button
        variant="secondary"
        accessibilityLabel={acceptAreaLabel(area)}
        className="shrink"
        onPress={() => onAccept(area)}
      >
        <Text numberOfLines={1} className="shrink">
          {suggestedAreaLabel(area)}
        </Text>
      </Button>
    )}
  </View>
);
