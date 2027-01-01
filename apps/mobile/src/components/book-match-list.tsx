import type { BookMatch } from '@personal-assistant/api-client';
import { describeMatch } from '@personal-assistant/shared';
import { View } from 'react-native';
import { OpenLibraryPicture } from '@/components/open-library-picture';
import { RowPressable } from '@/components/ui/row-pressable';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

/** Books to choose from, from one side of the screen to the other. */
export const BookMatchList = ({
  matches,
  isInSheet = false,
  disabled,
  onChoose,
}: {
  matches: BookMatch[];
  /** For a book whose title is known, but not who wrote it. */
  isInSheet?: boolean;
  disabled: boolean;
  onChoose: (match: BookMatch) => void;
}) => (
  <View className="border-t border-border">
    {matches.map((match) => {
      const [first, second] = isInSheet
        ? [match.author, match.title]
        : [match.title, match.author];
      const details = describeMatch(match);
      return (
        <RowPressable
          key={match.key}
          accessibilityLabel={[first, second, details]
            .filter(Boolean)
            .join(', ')}
          disabled={disabled}
          className={cn(
            'flex-row items-center gap-3.5 border-b border-border',
            isInSheet ? 'px-6 py-2' : 'px-4 py-2.5',
          )}
          onPress={() => onChoose(match)}
        >
          <OpenLibraryPicture
            coverId={match.openLibraryCoverId}
            width={isInSheet ? 40 : 44}
          />
          <View className="shrink">
            <Text className="font-medium">{first}</Text>
            {second && (
              <Text className="text-sm text-muted-foreground">{second}</Text>
            )}
            {details !== '' && (
              <Text className="text-sm text-muted-foreground">{details}</Text>
            )}
          </View>
        </RowPressable>
      );
    })}
  </View>
);
