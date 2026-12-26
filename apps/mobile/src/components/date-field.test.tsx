import { fireEvent, render, screen } from '@testing-library/react-native';
import { DateField } from './date-field';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const onChange = jest.fn();

async function open(value: string | null) {
  await render(
    <DateField
      label="Due date"
      value={value}
      isOverdue={false}
      onChange={onChange}
    />,
  );
  await fireEvent.press(screen.getByRole('button', { name: /^Due date/ }));
}
const press = (name: string) =>
  fireEvent.press(screen.getByRole('button', { name }));

beforeEach(() => {
  onChange.mockClear();
  jest.useFakeTimers({ now: new Date(2026, 0, 31, 12) });
});
afterEach(() => jest.useRealTimers());

it('opens on the month of the date, and moves between months', async () => {
  await open('2026-07-03');
  expect(screen.getByText('July 2026')).toBeOnTheScreen();
  await press('Previous month');
  await press('30 Jun 2026');
  expect(onChange).toHaveBeenCalledWith('2026-06-30');
});

it('counts shortcuts from today, across the end of a month', async () => {
  await open(null);
  expect(screen.getByRole('button', { name: 'Clear' })).toBeDisabled();
  await press('Tomorrow');
  expect(onChange).toHaveBeenCalledWith('2026-02-01');
});

it('can remove the date', async () => {
  await open('2026-07-03');
  await press('Clear');
  expect(onChange).toHaveBeenCalledWith(null);
});
