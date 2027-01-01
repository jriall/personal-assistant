import { createContext, useContext, type ReactNode } from 'react';
import { ChevronDownIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { colors } from '@/lib/theme';
import { cn } from '@/lib/utils';

/** Whether rows are closer together. */
const CompactFieldsContext = createContext(false);

/** Puts the properties of an item closer together, on its page or in a form. */
export const CompactFields = ({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) => (
  <CompactFieldsContext value>
    <View className={className}>{children}</View>
  </CompactFieldsContext>
);

/** A row naming a property, whose value opens a sheet when tapped. */
export function Field({
  label,
  value,
  disabled,
  hasError,
  onPress,
  trailing,
  isBoxed = false,
  isShared = false,
  children,
}: {
  label: string;
  /** The value in words, for screen readers. */
  value: string;
  disabled?: boolean;
  hasError?: boolean;
  onPress: () => void;
  /** A button at the end of the row, for something else. */
  trailing?: ReactNode;
  /** Looks like a text input, for a form that has some. */
  isBoxed?: boolean;
  /** Shares a line with another, with its name above its value. */
  isShared?: boolean;
  children: ReactNode;
}) {
  const isCompact = useContext(CompactFieldsContext);
  return isBoxed ? (
    <View className="gap-2">
      <Text className="text-sm font-medium">{label}</Text>
      <Pressable
        role="button"
        accessibilityLabel={`${label}: ${value}`}
        disabled={disabled}
        className={cn(
          'min-h-12 flex-row items-center justify-between rounded-md border border-input bg-card px-3 active:bg-accent',
          hasError && 'border-destructive',
        )}
        onPress={onPress}
      >
        {children}
        <ChevronDownIcon size={20} color={colors.mutedForeground} />
      </Pressable>
    </View>
  ) : (
    <View
      className={cn(
        // The line only shows for an error, but always takes up its space.
        'flex-row items-center border-b border-transparent',
        // The longer value gets more of the line.
        isShared && 'min-w-24 shrink grow',
        hasError && 'border-destructive',
      )}
    >
      <Pressable
        role="button"
        accessibilityLabel={`${label}: ${value}`}
        disabled={disabled}
        className={cn(
          'active:bg-accent',
          isCompact ? 'min-h-9 py-1' : 'min-h-12 py-2',
          isShared ? 'shrink grow' : 'flex-1 flex-row items-center gap-4',
        )}
        onPress={onPress}
      >
        <Text
          className={cn('text-muted-foreground', isShared ? 'text-sm' : 'w-24')}
        >
          {label}
        </Text>
        <View className={cn('flex-row items-center', !isShared && 'flex-1')}>
          {children}
        </View>
      </Pressable>
      {trailing}
    </View>
  );
}
