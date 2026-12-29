import type { ReactNode } from 'react';
import { View } from 'react-native';
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
} from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { moveZoom, type Size, type Zoom } from '@/lib/zoom';

const fill = { position: 'absolute', inset: 0 } as const;
const still = { from: { x: 0, y: 0 }, to: { x: 0, y: 0 }, scaleBy: 1 };

/** Fills its parent with an image that can be pinched to zoom, and dragged. */
export function Zoomable({
  image,
  zoom,
  children,
}: {
  image: Size;
  /** Where the image has been moved to. */
  zoom: SharedValue<Zoom>;
  children: ReactNode;
}) {
  const { width, height } = image;
  const box = useSharedValue<Size>({ width: 0, height: 0 });
  const fingers = useSharedValue({ x: 0, y: 0, count: 0 });

  const pinch = usePinchGesture({
    testID: 'zoom-pinch',
    onActivate: () => {
      'worklet';
      fingers.set({ x: 0, y: 0, count: 0 });
    },
    onUpdate: ({ focalX, focalY, scaleChange, numberOfPointers }) => {
      'worklet';
      const size = box.get();
      const last = fingers.get();
      const now = {
        x: focalX - size.width / 2,
        y: focalY - size.height / 2,
        count: numberOfPointers,
      };
      fingers.set(now);
      // The point between the fingers jumps when one is added or lifted, and
      // the image must not. The last finger can carry on dragging.
      const from = last.count === now.count ? last : now;
      zoom.set(
        moveZoom(
          zoom.get(),
          { from, to: now, scaleBy: scaleChange },
          { width, height },
          size,
        ),
      );
    },
  });
  const pan = usePanGesture({
    testID: 'zoom-pan',
    // A pinch also moves the image, so two fingers would move it twice.
    maxPointers: 1,
    onUpdate: ({ changeX, changeY }) => {
      'worklet';
      zoom.set(
        moveZoom(
          zoom.get(),
          { from: still.from, to: { x: changeX, y: changeY }, scaleBy: 1 },
          { width, height },
          box.get(),
        ),
      );
    },
  });
  const gesture = useSimultaneousGestures(pinch, pan);

  const style = useAnimatedStyle(() => {
    const { x, y, scale } = zoom.get();
    return {
      transform: [{ translateX: x }, { translateY: y }, { scale }],
    };
  });

  return (
    // Gestures do not reach a modal from the root view of the app.
    <GestureHandlerRootView style={fill}>
      <GestureDetector gesture={gesture}>
        {/* Stays still, because positions are measured from it. */}
        <View
          testID="zoom-box"
          collapsable={false}
          className="flex-1 overflow-hidden"
          onLayout={({ nativeEvent }) => {
            const { width: boxWidth, height: boxHeight } = nativeEvent.layout;
            const size = { width: boxWidth, height: boxHeight };
            box.set(size);
            // A message below can make the box smaller.
            zoom.set(moveZoom(zoom.get(), still, { width, height }, size));
          }}
        >
          <Animated.View testID="zoomed" style={[fill, style]}>
            {children}
          </Animated.View>
        </View>
      </GestureDetector>
    </GestureHandlerRootView>
  );
}
