import type { ReactNode } from 'react';
import { View } from 'react-native';

/** Stays above a list, with a shadow to show that the list scrolls under it. */
export const ListHeader = ({ children }: { children: ReactNode }) => (
  // The list comes later, so it would otherwise cover the shadow.
  <View className="z-10 shrink-0 bg-background shadow-md">{children}</View>
);
