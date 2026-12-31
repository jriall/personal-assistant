import type { ReactNode } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Text } from '@/components/ui/text';
import { slide } from '@/lib/motion';
import { cn } from '@/lib/utils';

/** Part of the homepage. Its rows reach the edges of the screen, as they do in the lists. */
export const HomeSection = ({
  title,
  nested,
  isNested = false,
  children,
}: {
  title: string;
  /** Another section, below the rows of this one. */
  nested?: ReactNode;
  /** Whether it is within another section, whose title stands out more. */
  isNested?: boolean;
  /** Its rows. There is no line for them if this is false. */
  children: ReactNode;
}) => (
  // Slides up when a section above it gets shorter.
  <Animated.View layout={slide}>
    <View role="region" aria-label={title} className="pt-3">
      <Text
        role="heading"
        className={cn('px-4 pb-2 font-semibold', !isNested && 'text-xl')}
      >
        {title}
      </Text>
      {children && <View className="border-t border-border">{children}</View>}
      {nested}
    </View>
  </Animated.View>
);
