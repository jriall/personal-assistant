import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { ViewStyle } from 'react-native';
import { getAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { Lagging, LaggingScrollView, leavesAfter } from '@/components/lagging';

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
    </LaggingScrollView>,
  );
  await fireEvent(screen.getByTestId('picture'), 'layout', {
    nativeEvent: { layout: { height: 180 } },
  });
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
const style = () => readStyle(screen.getByTestId('picture'));

it.each([
  { at: 'the top', y: 0, moved: 0, opacity: 1 },
  { at: 'the middle', y: 130, moved: 52, opacity: 0.65 },
  { at: 'where it has left', y: 300, moved: 120, opacity: 0.3 },
  { at: 'a place below it', y: 900, moved: 120, opacity: 0.3 },
])(
  'moves the picture by $moved and fades it at $at',
  async ({ y, moved, opacity }) => {
    await show();
    await scrollTo(y);
    const [{ translateY }] = style().transform as [{ translateY: number }];
    expect(translateY).toBeCloseTo(moved);
    expect(style().opacity).toBeCloseTo(opacity);
  },
);

it('knows when the picture has left', () => {
  expect(leavesAfter(180)).toBeCloseTo(300);
});

it('keeps the picture as it is with reduced motion', async () => {
  mockIsMotionReduced = true;
  await show();
  await scrollTo(100);
  expect(style()).toMatchObject({ transform: [{ translateY: 0 }], opacity: 1 });
});
