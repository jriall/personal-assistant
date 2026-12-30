import type { ReactNode } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Text } from '@/components/ui/text';
import { slide } from '@/lib/motion';

/** Part of the homepage. Its rows reach the edges of the screen, as they do in the lists. */
export const HomeSection = ({
  title,
  link,
  children,
}: {
  title: string;
  /** To everything that the section shows part of. */
  link?: ReactNode;
  children: ReactNode;
}) => (
  // Slides up when a section above it gets shorter.
  <Animated.View layout={slide}>
    <View role="region" aria-label={title} className="pt-3">
      <View className="flex-row items-center justify-between pr-1 pb-2 pl-4">
        <Text role="heading" className="text-lg font-semibold">
          {title}
        </Text>
        {link}
      </View>
      <View className="border-t border-border">{children}</View>
    </View>
  </Animated.View>
);
