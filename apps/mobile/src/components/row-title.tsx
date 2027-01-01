import { FileTextIcon, RepeatIcon } from 'lucide-react-native';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { colors } from '@/lib/theme';
import { cn } from '@/lib/utils';

const hasDescription = (description: string | null) => !!description?.trim();

/** What a screen reader says about the icon, as part of the row's label. */
export const descriptionLabel = (description: string | null) =>
  hasDescription(description) && 'has a description';

/** The title of an item in a list, with an icon if it has a description or repeats. */
export const RowTitle = ({
  title,
  description,
  isRecurring = false,
  linesMax,
  className,
}: {
  title: string;
  description: string | null;
  /** Whether it belongs to a recurring task. */
  isRecurring?: boolean;
  /** Cuts a longer title short. */
  linesMax?: number;
  className?: string;
}) => (
  <View className="flex-row gap-2">
    {isRecurring && (
      <View testID="repeat-icon" className="h-6 justify-center">
        <RepeatIcon size={16} color={colors.mutedForeground} />
      </View>
    )}
    {hasDescription(description) && (
      // Level with the first line of a long title.
      <View testID="description-icon" className="h-6 justify-center">
        <FileTextIcon size={16} color={colors.mutedForeground} />
      </View>
    )}
    <Text
      numberOfLines={linesMax}
      className={cn('shrink font-medium', className)}
    >
      {title}
    </Text>
  </View>
);
