import { useState, type ReactNode } from 'react';
import Animated from 'react-native-reanimated';
import { fromLeft, fromRight } from '@/lib/motion';

/**
 * What is below `ViewTabs`. Choosing another view replaces it, and the new one
 * comes in from the side that its tab is on.
 */
export function ViewContent<View extends string>({
  tabs,
  current,
  children,
}: {
  tabs: { view: View }[];
  current: View;
  children: ReactNode;
}) {
  const index = tabs.findIndex(({ view }) => view === current);
  // Nothing moves when the screen opens.
  const [last, setLast] = useState<{
    index: number;
    entering?: typeof fromLeft | typeof fromRight;
  }>({ index });
  if (last.index !== index) {
    setLast({ index, entering: index > last.index ? fromRight : fromLeft });
  }
  return (
    <Animated.View
      key={current}
      testID="view-content"
      entering={last.entering}
      style={{ flex: 1 }}
    >
      {children}
    </Animated.View>
  );
}
