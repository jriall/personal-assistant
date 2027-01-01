import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { ViewStyle } from 'react-native';
import { getAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { Lagging, LaggingEdge, LaggingScrollView } from '@/components/lagging';

// Nothing scrolls in the tests, so they set how far the page has.
let mockOffset: SharedValue<number>;
let mockIsMotionReduced = false;
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  ...jest.requireActual<object>('react-native-reanimated'),
  useReducedMotion: () => mockIsMotionReduced,
  useScrollOffset: (_ref: unknown, offset: SharedValue<number>) => {
    mockOffset = offset;
  },
}));

beforeEach(() => {
  mockIsMotionReduced = false;
  jest.useFakeTimers();
});
afterEach(() => jest.useRealTimers());

async function show() {
  await render(
    <LaggingScrollView>
      <Lagging testID="picture" />
      <LaggingEdge testID="edge" />
    </LaggingScrollView>,
  );
  const layOut = (id: string, height: number) =>
    fireEvent(screen.getByTestId(id), 'layout', {
      nativeEvent: { layout: { height } },
    });
  await layOut('picture', 200);
  await layOut('edge', 70);
}
const scrollTo = (y: number) =>
  act(() => {
    mockOffset.set(y);
    jest.advanceTimersByTime(50);
  });
// Its type is that of its version for browsers, which does nothing.
const readStyle = getAnimatedStyle as unknown as (
  element: ReturnType<typeof screen.getByTestId>,
) => ViewStyle;
const style = (id: string) => readStyle(screen.getByTestId(id));

it.each([
  { at: 'the top', y: 0, moved: 0, opacity: 0 },
  { at: 'the start', y: 7, moved: 4.2, opacity: 0.4 },
  { at: 'the middle', y: 100, moved: 60, opacity: 1 },
  { at: 'a place below it', y: 900, moved: 120, opacity: 1 },
])('moves the picture by $moved at $at', async ({ y, moved, opacity }) => {
  await show();
  await scrollTo(y);
  const [{ translateY }] = style('picture').transform as [
    { translateY: number },
  ];
  expect(translateY).toBeCloseTo(moved);
  expect(style('edge').opacity).toBeCloseTo(opacity);
});

it('keeps the picture still with reduced motion', async () => {
  mockIsMotionReduced = true;
  await show();
  await scrollTo(100);
  expect(style('picture')).toMatchObject({ transform: [{ translateY: 0 }] });
  expect(style('edge')).toMatchObject({ opacity: 0 });
});
