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
  children,
}: {
  label: string;
  /** The value in words, for screen readers. */
  value: string;
  disabled?: boolean;
  hasError?: boolean;
  onPress: () => void;
  children: ReactNode;
}) => (
  <Pressable
    role="button"
    accessibilityLabel={`${label}: ${value}`}
    disabled={disabled}
    className={cn(
      'min-h-12 flex-row items-center gap-4 border-b border-border py-2 active:bg-accent',
      hasError && 'border-destructive',
    )}
    onPress={onPress}
  >
    <Text className="w-24 text-muted-foreground">{label}</Text>
    <View className="flex-1 flex-row items-center">{children}</View>
  </Pressable>
);
