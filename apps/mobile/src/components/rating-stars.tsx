import {
  describeRating,
  ratingOptions,
  toggleRating,
} from '@personal-assistant/shared';
import { StarIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { colors } from '@/lib/theme';

const choices = [...ratingOptions].reverse();

/** Five stars for rating something. Choosing its rating again removes it. */
export const RatingStars = ({
  value,
  onChange,
}: {
  value: number | null;
  onChange: (rating: number | null) => void;
}) => (
  <View className="items-center">
    <View role="group" aria-label="Rating" className="flex-row">
      {choices.map(({ value: rating, spokenLabel }) => {
        const isOn = rating <= (value ?? 0);
        return (
          <Pressable
            key={rating}
            role="button"
            aria-selected={rating === value}
            accessibilityLabel={spokenLabel}
            // Makes it 48 high to tap, Android's minimum.
            hitSlop={{ top: 2, bottom: 2 }}
            className="rounded-md p-1.75 active:bg-accent"
            onPress={() => onChange(toggleRating(value, rating))}
          >
            <StarIcon
              size={30}
              strokeWidth={1.75}
              color={isOn ? colors.primary : colors.input}
              fill={isOn ? colors.primary : 'none'}
            />
          </Pressable>
        );
      })}
    </View>
    <Text aria-hidden className="text-sm text-muted-foreground">
      {describeRating(value)}
    </Text>
  </View>
);
