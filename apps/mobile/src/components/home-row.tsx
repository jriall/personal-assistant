import type { ReactNode } from 'react';
import { View } from 'react-native';

/** The icon of a row, where tasks have their circle, so that all titles line up. */
export const HomeRowIcon = ({ children }: { children: ReactNode }) => (
  // Level with the first line of a long title.
  <View className="h-12 w-14 items-center justify-center">{children}</View>
);
