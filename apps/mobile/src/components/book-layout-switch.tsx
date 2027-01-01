import type { BookLayout } from '@personal-assistant/shared';
import { LayoutGridIcon, ListIcon, type LucideIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { colors } from '@/lib/theme';
import { cn } from '@/lib/utils';

const layouts: { value: BookLayout; label: string; icon: LucideIcon }[] = [
  { value: 'list', label: 'List', icon: ListIcon },
  { value: 'covers', label: 'Covers', icon: LayoutGridIcon },
];

/** Changes between a list of books and a grid of their covers. */
export const BookLayoutSwitch = ({
  value,
  onChange,
}: {
  value: BookLayout;
  onChange: (layout: BookLayout) => void;
}) => (
  <View
    role="radiogroup"
    aria-label="Show as"
    className="flex-row gap-0.5 rounded-lg border border-border p-0.5"
  >
    {layouts.map(({ value: layout, label, icon: Icon }, index) => {
      const isChosen = layout === value;
      return (
        <Pressable
          key={layout}
          role="radio"
          aria-checked={isChosen}
          accessibilityLabel={label}
          // Makes it 48 to tap, Android's minimum, without reaching the other.
          hitSlop={{
            top: 9,
            bottom: 9,
            left: index === 0 ? 14 : 0,
            right: index === 0 ? 0 : 14,
          }}
          className={cn(
            'h-7.5 w-8.5 items-center justify-center rounded-md',
            isChosen ? 'bg-secondary' : 'active:bg-accent',
          )}
          onPress={() => onChange(layout)}
        >
          <Icon
            size={17}
            color={isChosen ? colors.foreground : colors.mutedForeground}
          />
        </Pressable>
      );
    })}
  </View>
);
