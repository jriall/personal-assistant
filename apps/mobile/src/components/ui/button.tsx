import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { Pressable } from 'react-native';
import { TextClassContext } from '@/components/ui/text';
import { cn } from '@/lib/utils';

// At least 48 high, Android's minimum size for something to tap.
const buttonVariants = cva(
  'h-12 shrink-0 flex-row items-center justify-center gap-2 rounded-md px-5',
  {
    variants: {
      variant: {
        default: 'bg-primary active:bg-primary/90',
        outline: 'border border-input bg-card active:bg-accent',
      },
    },
    defaultVariants: { variant: 'default' },
  },
);

const buttonTextVariants = cva('text-base font-medium', {
  variants: {
    variant: {
      default: 'text-primary-foreground',
      outline: 'text-foreground',
    },
  },
  defaultVariants: { variant: 'default' },
});

export function Button({
  className,
  variant,
  ...props
}: ComponentProps<typeof Pressable> & VariantProps<typeof buttonVariants>) {
  return (
    <TextClassContext.Provider value={buttonTextVariants({ variant })}>
      <Pressable
        role="button"
        className={cn(
          buttonVariants({ variant }),
          props.disabled && 'opacity-50',
          className,
        )}
        {...props}
      />
    </TextClassContext.Provider>
  );
}
