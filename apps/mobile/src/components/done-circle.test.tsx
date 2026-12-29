import { fireEvent, render, screen } from '@testing-library/react-native';
import { performAndroidHapticsAsync } from 'expo-haptics';
import { DoneCircle } from '@/components/done-circle';

jest.mock('expo-haptics', () => ({
  AndroidHaptics: { Confirm: 'confirm' },
  performAndroidHapticsAsync: jest.fn(async () => undefined),
}));

const onPress = jest.fn();
beforeEach(() => jest.clearAllMocks());

it.each([
  ['open', 1],
  ['done', 0],
  ['not_doing', 0],
] as const)('vibrates only to finish a task: %s', async (state, times) => {
  await render(
    <DoneCircle
      title="Buy milk"
      state={state}
      disabled={false}
      onPress={onPress}
    />,
  );
  await fireEvent.press(
    screen.getByRole('checkbox', { name: 'Done: Buy milk' }),
  );
  expect(onPress).toHaveBeenCalledTimes(1);
  expect(performAndroidHapticsAsync).toHaveBeenCalledTimes(times);
});
