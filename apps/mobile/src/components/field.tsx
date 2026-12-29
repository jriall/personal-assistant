import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

/** A row naming a property, whose value opens a sheet when tapped. */
export const Field = ({
  label,
  value,
  disabled,
  hasError,
  onPress,
  trailing,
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
  children: ReactNode;
}) => (
  <View
    className={cn(
      'flex-row items-center border-b border-border',
      hasError && 'border-destructive',
    )}
  >
    <Pressable
      role="button"
      accessibilityLabel={`${label}: ${value}`}
      disabled={disabled}
      className="min-h-12 flex-1 flex-row items-center gap-4 py-2 active:bg-accent"
      onPress={onPress}
    >
      <Text className="w-24 text-muted-foreground">{label}</Text>
      <View className="flex-1 flex-row items-center">{children}</View>
    </Pressable>
    {trailing}
  </View>
);
