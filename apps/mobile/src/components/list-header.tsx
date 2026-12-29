import type { ReactNode } from 'react';
import { View } from 'react-native';

/** Stays above a list, with a shadow to show that the list scrolls under it. */
export const ListHeader = ({ children }: { children: ReactNode }) => (
  // The list comes later, so it would otherwise cover the shadow.
  // Darker than usual shadows, which would not show on a dark background.
  <View className="z-10 shrink-0 bg-background shadow-[0_4px_8px_rgba(0,0,0,0.5)]">
    {children}
  </View>
);
