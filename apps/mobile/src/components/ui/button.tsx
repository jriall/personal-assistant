import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import type { Pressable } from 'react-native';
import { ShrinkingPressable } from '@/components/ui/shrinking-pressable';
import { TextClassContext } from '@/components/ui/text';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'shrink-0 flex-row items-center justify-center rounded-md',
  {
    variants: {
      variant: {
        default: 'bg-primary active:bg-primary/90',
        secondary: 'bg-muted active:bg-accent',
        ghost: 'active:bg-accent',
        destructive: 'bg-destructive/15 active:bg-destructive/25',
      },
      size: {
        default: 'h-12 gap-2 px-5',
        sm: 'h-9 gap-1.5 px-3',
      },
    },
  },
);

const buttonTextVariants = cva('font-medium', {
  variants: {
    variant: {
      default: 'text-primary-foreground',
      secondary: 'text-foreground',
      ghost: 'text-foreground',
      destructive: 'text-destructive',
    },
    size: { default: 'text-base', sm: 'text-sm' },
  },
});

/** Makes a small button 48 high to tap, Android's minimum. */
const SMALL_HIT_SLOP = { top: 6, bottom: 6 };

/**
 * Only the main action of a screen or form is large, and fills the width. The
 * others are small, and as wide as their words, so place them with `self-start`
 * or in a row.
 */
export function Button({
  className,
  variant = 'default',
  size = variant === 'default' ? 'default' : 'sm',
  ...props
}: Omit<ComponentProps<typeof Pressable>, 'style'> &
  VariantProps<typeof buttonVariants>) {
  return (
    <TextClassContext.Provider value={buttonTextVariants({ variant, size })}>
      <ShrinkingPressable
        role="button"
        hitSlop={size === 'sm' ? SMALL_HIT_SLOP : undefined}
        className={cn(
          buttonVariants({ variant, size }),
          props.disabled && 'opacity-50',
          className,
        )}
        {...props}
      />
    </TextClassContext.Provider>
  );
}
