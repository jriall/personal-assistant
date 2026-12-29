import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Holds a list that has no tab. Others have the tab bar below them, which keeps
 * them above Android's navigation bar.
 */
export function ListScreen({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      testID="list-screen"
      className="flex-1 bg-background"
      style={{ paddingBottom: insets.bottom }}
    >
      {children}
    </View>
  );
}
