import { views } from '@personal-assistant/shared';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { ViewTabs } from '@/components/view-tabs';

function Tabs() {
  const [current, setCurrent] = useState(views[0]?.view ?? 'inbox');
  return <ViewTabs tabs={views} current={current} onChange={setCurrent} />;
}

it('underlines whichever tab is current', async () => {
  await render(<Tabs />);
  expect(screen.queryByTestId('current-tab-underline')).toBeNull();

  // Tests have no real layout, so give each tab a different place and width.
  const positions = views.map(({ label }, index) => ({
    label,
    left: index * 100,
    width: 50 + index,
  }));
  for (const { label, left, width } of positions) {
    await fireEvent(screen.getByRole('tab', { name: label }), 'layout', {
      nativeEvent: { layout: { x: left, y: 0, width, height: 48 } },
    });
  }

  for (const { label, left, width } of positions) {
    await fireEvent.press(screen.getByRole('tab', { name: label }));
    expect(screen.getByRole('tab', { selected: true })).toHaveAccessibleName(
      label,
    );
    expect(screen.getByTestId('current-tab-underline')).toHaveStyle({
      left,
      width,
    });
  }
});
