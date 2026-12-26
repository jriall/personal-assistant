import { Slot } from '@rn-primitives/slot';
import { createContext, useContext, type ComponentProps } from 'react';
import { Text as NativeText } from 'react-native';
import { cn } from '@/lib/utils';

/** Lets a component such as Button style the text inside it. */
export const TextClassContext = createContext<string | undefined>(undefined);

export function Text({
  className,
  asChild = false,
  ...props
}: ComponentProps<typeof NativeText> & { asChild?: boolean }) {
  const inherited = useContext(TextClassContext);
  const Component = asChild ? Slot : NativeText;
  return (
    <Component
      className={cn('text-base text-foreground', inherited, className)}
      {...props}
    />
  );
}
