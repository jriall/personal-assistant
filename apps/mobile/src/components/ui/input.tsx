import type { ComponentProps } from 'react';
import { TextInput } from 'react-native';
import { colors } from '@/lib/theme';
import { cn } from '@/lib/utils';

export const Input = ({
  className,
  ...props
}: ComponentProps<typeof TextInput>) => (
  <TextInput
    placeholderTextColor={colors.mutedForeground}
    selectionColor={colors.primary}
    className={cn(
      'min-h-12 rounded-md border border-input bg-card px-3 py-2.5 text-base text-foreground focus:border-ring',
      className,
    )}
    {...props}
  />
);
