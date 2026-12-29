import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { Text } from 'react-native';
import { ListRow, useSlidesAway } from '@/components/list-row';
import { ViewContent } from '@/components/view-content';
import { ViewTabs } from '@/components/view-tabs';

jest.mock('react-native-reanimated', () =>
  jest.requireActual<object>('react-native-reanimated/mock'),
);
// Names, so that the tests can tell which one was used.
jest.mock('@/lib/motion', () => ({
  fadeOut: 'fadeOut',
  slideAway: 'slideAway',
  fromLeft: 'fromLeft',
  fromRight: 'fromRight',
}));

function Row({ isFinishing }: { isFinishing: boolean }) {
  useSlidesAway(isFinishing);
  return null;
}

it('slides a row away only while its item is being finished', async () => {
  const row = (isFinishing: boolean) => (
    <ListRow isNew={false}>
      <Row isFinishing={isFinishing} />
    </ListRow>
  );
  const exiting = () => screen.getByTestId('list-row').props.exiting;
  const { rerender } = await render(row(false));
  expect(exiting()).toBe('fadeOut');
  await rerender(row(true));
  expect(exiting()).toBe('slideAway');
  // It could not be saved, or the list also shows what is finished.
  await rerender(row(false));
  expect(exiting()).toBe('fadeOut');
});

const tabs = ['First', 'Second', 'Third'].map((label) => ({
  view: label,
  label,
}));
function Views() {
  const [current, setCurrent] = useState('Second');
  return (
    <>
      <ViewTabs tabs={tabs} current={current} onChange={setCurrent} />
      <ViewContent tabs={tabs} current={current}>
        <Text>List of {current}</Text>
      </ViewContent>
    </>
  );
}

it('brings in another view from the side that its tab is on', async () => {
  await render(<Views />);
  const entering = () => screen.getByTestId('view-content').props.entering;
  expect(entering()).toBeUndefined();
  for (const [name, side] of [
    ['Third', 'fromRight'],
    ['First', 'fromLeft'],
    ['Second', 'fromRight'],
  ] as const) {
    await fireEvent.press(screen.getByRole('tab', { name }));
    expect(screen.getByText(`List of ${name}`)).toBeOnTheScreen();
    expect(entering()).toBe(side);
  }
});
