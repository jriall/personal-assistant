import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { VideoPlayer } from 'expo-video';
import { AppState, type AppStateStatus } from 'react-native';
import { Ship } from '@/components/ship';

let mockToday = '2026-07-03';
let mockIsFocused = true;
let mockIsMotionReduced = false;
jest.mock('@/hooks/use-today', () => ({ useToday: () => mockToday }));
jest.mock('expo-router', () => ({ useIsFocused: () => mockIsFocused }));
jest.mock('react-native-reanimated', () => ({
  useReducedMotion: () => mockIsMotionReduced,
}));
// The real view does not pass on its player, and the player here is Expo's own
// stand-in.
jest.mock('expo-video', () => ({
  useVideoPlayer:
    jest.requireActual<typeof import('expo-video')>('expo-video')
      .useVideoPlayer,
  VideoView: 'VideoView',
}));

const hidden = { includeHiddenElements: true };
const video = () => screen.getByTestId('ship-video', hidden);
const player = () => video().props.player as VideoPlayer;

beforeEach(() => {
  mockToday = '2026-07-03';
  mockIsFocused = true;
  mockIsMotionReduced = false;
  AppState.currentState = 'active';
});
afterEach(() => jest.restoreAllMocks());

it('covers the video with the still until it has something to show', async () => {
  await render(<Ship />);
  expect(screen.getByTestId('ship-still')).toBeOnTheScreen();

  await fireEvent(video(), 'firstFrameRender');
  expect(screen.queryByTestId('ship-still')).toBeNull();
});

it('covers the next ship too, if the day changes while she is shown', async () => {
  await render(<Ship />);
  await fireEvent(video(), 'firstFrameRender');
  const before = player();

  mockToday = '2026-07-04';
  await screen.rerender(<Ship />);
  expect(screen.getByTestId('ship-still')).toBeOnTheScreen();
  expect(player()).not.toBe(before);

  await fireEvent(video(), 'firstFrameRender');
  expect(screen.queryByTestId('ship-still')).toBeNull();
});

it('repeats without sound, and lets the phone lock', async () => {
  await render(<Ship />);
  expect(player()).toMatchObject({
    playing: true,
    loop: true,
    muted: true,
    keepScreenOnWhilePlaying: false,
  });
});

it('only plays while she can be seen', async () => {
  let changeState: (state: AppStateStatus) => void = () => undefined;
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    changeState = (state) => {
      AppState.currentState = state;
      listener(state);
    };
    return { remove: () => undefined };
  });
  await render(<Ship />);
  expect(player().playing).toBe(true);

  await screen.rerender(<Ship isInView={false} />);
  expect(player().playing).toBe(false);
  await screen.rerender(<Ship />);
  expect(player().playing).toBe(true);

  await act(() => changeState('background'));
  expect(player().playing).toBe(false);
  await act(() => changeState('active'));
  expect(player().playing).toBe(true);

  mockIsFocused = false;
  await screen.rerender(<Ship />);
  expect(player().playing).toBe(false);
});

it('only shows the still with reduced motion', async () => {
  mockIsMotionReduced = true;
  await render(<Ship />);
  expect(screen.getByTestId('ship-still')).toBeOnTheScreen();
  expect(screen.queryByTestId('ship-video', hidden)).toBeNull();
});
