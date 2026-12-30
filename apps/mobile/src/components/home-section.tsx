import type { ReactNode } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Text } from '@/components/ui/text';
import { slide } from '@/lib/motion';

/** Part of the homepage. Its rows reach the edges of the screen, as they do in the lists. */
export const HomeSection = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) => (
  // Slides up when a section above it gets shorter.
  <Animated.View layout={slide}>
    <View role="region" aria-label={title} className="pt-3">
      <Text role="heading" className="px-4 pb-2 text-lg font-semibold">
        {title}
      </Text>
      <View className="border-t border-border">{children}</View>
    </View>
  </Animated.View>
);
