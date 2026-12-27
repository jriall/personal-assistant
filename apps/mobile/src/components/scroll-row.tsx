import { useState, type ComponentProps } from 'react';
import { ScrollView, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { cn } from '@/lib/utils';

/** A row that scrolls sideways, with a shadow at each edge that hides more. */
export function ScrollRow({
  className,
  ...props
}: Omit<
  ComponentProps<typeof ScrollView>,
  'horizontal' | 'onScroll' | 'onLayout' | 'onContentSizeChange'
>) {
  const [width, setWidth] = useState(0);
  const [contentWidth, setContentWidth] = useState(0);
  const [offset, setOffset] = useState(0);
  // Positions can be a fraction of a pixel out at either end.
  const hidesLeft = offset > 1;
  const hidesRight = width > 0 && contentWidth - width - offset > 1;
  return (
    // A long list below would otherwise squash this row.
    <View className={cn('shrink-0', className)}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="grow-0"
        scrollEventThrottle={16}
        onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
        onContentSizeChange={setContentWidth}
        onScroll={({ nativeEvent }) => setOffset(nativeEvent.contentOffset.x)}
        {...props}
      />
      <EdgeShadow side="left" isVisible={hidesLeft} />
      <EdgeShadow side="right" isVisible={hidesRight} />
    </View>
  );
}

function EdgeShadow({
  side,
  isVisible,
}: {
  side: 'left' | 'right';
  isVisible: boolean;
}) {
  const isMotionReduced = useReducedMotion();
  return (
    <Animated.View
      testID={`${side}-edge-shadow`}
      style={{
        position: 'absolute',
        top: 0,
        bottom: 0,
        [side]: 0,
        width: 24,
        // The foreground colour, fading out towards the middle of the row.
        backgroundImage: `linear-gradient(to ${side}, rgba(28, 27, 26, 0), rgba(28, 27, 26, 0.18))`,
        // What is under the shadow can still be tapped.
        pointerEvents: 'none',
        opacity: isVisible ? 1 : 0,
        transitionProperty: 'opacity',
        // Transitions ignore the phone's reduced motion setting.
        transitionDuration: isMotionReduced ? 0 : 150,
      }}
    />
  );
}
