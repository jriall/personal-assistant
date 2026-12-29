import { act, fireEvent, render, screen } from '@testing-library/react-native';
import {
  fireGestureHandler,
  getByGestureTestId,
} from 'react-native-gesture-handler/jest-utils';
import { useSharedValue } from 'react-native-reanimated';
import { unzoomed } from '@/lib/zoom';
import { Zoomable } from './zoomable';

// Jest has no second thread, which the gesture library would set up.
jest.mock('react-native-worklets', () => ({
  ...jest.requireActual<object>('react-native-worklets'),
  getUIRuntimeHolder: () => ({}),
}));
// Reanimated does not update styles in Jest, so this works them out when asked.
let mockStyle: () => unknown;
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  ...jest.requireActual<object>('react-native-reanimated'),
  useAnimatedStyle: (style: () => unknown) => {
    mockStyle = style;
    return {};
  },
}));

const gesture = (id: string, events: object[]) =>
  act(() => fireGestureHandler(getByGestureTestId(id), events));
const drag = (translationX: number, translationY: number) =>
  gesture('zoom-pan', [
    { translationX: 0, translationY: 0 },
    { translationX: 0, translationY: 0 },
    { translationX, translationY },
  ]);
const moved = (translateX: number, translateY: number, scale: number) => ({
  transform: [{ translateX }, { translateY }, { scale }],
});

function Image() {
  const zoom = useSharedValue(unzoomed);
  return (
    <Zoomable image={{ width: 40, height: 30 }} zoom={zoom}>
      {null}
    </Zoomable>
  );
}

beforeEach(async () => {
  await render(<Image />);
  await fireEvent(screen.getByTestId('zoom-box'), 'layout', {
    nativeEvent: { layout: { width: 400, height: 800 } },
  });
});

it('zooms with two fingers, then moves with one', async () => {
  const two = { focalX: 200, focalY: 400, numberOfPointers: 2 };
  await gesture('zoom-pinch', [
    { ...two, scale: 1 },
    { ...two, scale: 1 },
    { ...two, scale: 4 },
    // Lifting one finger leaves the other somewhere else.
    { focalX: 300, focalY: 500, numberOfPointers: 1, scale: 4 },
    { focalX: 310, focalY: 520, numberOfPointers: 1, scale: 4 },
  ]);
  expect(mockStyle()).toEqual(moved(10, 20, 4));
  await drag(30, -5);
  expect(mockStyle()).toEqual(moved(40, 15, 4));
});

it('does not move an image that is not zoomed', async () => {
  await drag(30, 5);
  expect(mockStyle()).toEqual(moved(0, 0, 1));
});
