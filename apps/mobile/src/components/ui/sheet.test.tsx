import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { Sheet, SheetButton } from '@/components/ui/sheet';
import { PauseIcon } from 'lucide-react-native';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const onChoose = jest.fn();
const sheet = (isOpen: boolean, name: string) => (
  <Sheet
    title={`Title ${name}`}
    action={<Text>Action {name}</Text>}
    isOpen={isOpen}
    onClose={jest.fn()}
  >
    <SheetButton icon={PauseIcon} label={`Choose ${name}`} onPress={onChoose} />
  </Sheet>
);
const choose = (name: string) =>
  fireEvent.press(screen.getByRole('button', { name: `Choose ${name}` }));

it('keeps what it showed until it has slid away, but cannot be used', async () => {
  const { rerender } = await render(sheet(true, 'before'));
  await choose('before');
  expect(onChoose).toHaveBeenCalledTimes(1);

  // What it holds often changes as it closes, such as to what was saved.
  await rerender(sheet(false, 'after'));
  for (const part of ['Title', 'Action', 'Choose']) {
    expect(screen.getByText(`${part} before`)).toBeOnTheScreen();
  }
  await choose('before');
  expect(onChoose).toHaveBeenCalledTimes(1);

  await act(async () => jest.advanceTimersByTime(150));
  expect(screen.queryByText('Title before')).toBeNull();
});

it('shows the latest content when it opens again while closing', async () => {
  const { rerender } = await render(sheet(true, 'first'));
  await rerender(sheet(false, 'first'));
  await rerender(sheet(true, 'second'));
  await act(async () => jest.advanceTimersByTime(1000));
  expect(screen.getByText('Title second')).toBeOnTheScreen();
  expect(screen.queryByText('Title first')).toBeNull();
});
