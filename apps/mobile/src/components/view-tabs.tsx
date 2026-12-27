import {
  ArchiveIcon,
  CircleCheckIcon,
  type LucideIcon,
} from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { Text } from '@/components/ui/text';
import { colors } from '@/lib/theme';
import { cn } from '@/lib/utils';

const icons: Record<string, LucideIcon | undefined> = {
  completed: CircleCheckIcon,
  archived: ArchiveIcon,
};

/** Where a tab is within the row. */
type Position = { left: number; width: number };

/** The row above a list that chooses which of its views to show. */
export function ViewTabs<View extends string>({
  tabs,
  current,
  onChange,
}: {
  tabs: { view: View; label: string }[];
  current: View;
  onChange: (view: View) => void;
}) {
  const [positions, setPositions] = useState<Partial<Record<string, Position>>>(
    {},
  );
  const isMotionReduced = useReducedMotion();
  const position = positions[current];
  return (
    <ScrollView
      horizontal
      role="tablist"
      showsHorizontalScrollIndicator={false}
      // A long list below would otherwise squash this row.
      className="shrink-0 grow-0 border-b border-border"
      contentContainerClassName="px-2"
    >
      {tabs.map(({ view, label }) => {
        const isCurrent = view === current;
        const Icon = icons[view];
        return (
          <Pressable
            key={view}
            role="tab"
            aria-selected={isCurrent}
            className="h-12 flex-row items-center gap-1.5 px-3"
            onLayout={({ nativeEvent: { layout } }) =>
              setPositions((previous) => ({
                ...previous,
                [view]: { left: layout.x, width: layout.width },
              }))
            }
            onPress={() => onChange(view)}
          >
            {Icon && (
              <Icon
                size={16}
                color={isCurrent ? colors.foreground : colors.mutedForeground}
              />
            )}
            <Text className={cn(!isCurrent && 'text-muted-foreground')}>
              {label}
            </Text>
          </Pressable>
        );
      })}
      {/* One line for the whole row, so that it can slide between tabs. It
          appears once the current tab has been measured, so it does not slide
          in when the screen opens. */}
      {position && (
        <Animated.View
          testID="current-tab-underline"
          style={{
            position: 'absolute',
            bottom: 0,
            height: 2,
            backgroundColor: colors.foreground,
            pointerEvents: 'none',
            ...position,
            transitionProperty: ['left', 'width'],
            // Transitions ignore the phone's reduced motion setting.
            transitionDuration: isMotionReduced ? 0 : 200,
            transitionTimingFunction: 'ease-out',
          }}
        />
      )}
    </ScrollView>
  );
}
