import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { ScrollRow } from '@/components/scroll-row';

async function renderRow(contentWidth: number) {
  await render(
    <ScrollRow testID="row">
      <Text>Next</Text>
    </ScrollRow>,
  );
  // Tests have no real layout.
  const row = screen.getByTestId('row');
  await fireEvent(row, 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 48 } },
  });
  await fireEvent(row, 'contentSizeChange', contentWidth, 48);
  return (x: number) =>
    fireEvent(row, 'scroll', { nativeEvent: { contentOffset: { x, y: 0 } } });
}

function expectShadows({ left, right }: { left: boolean; right: boolean }) {
  expect(screen.getByTestId('left-edge-shadow')).toHaveStyle({
    opacity: left ? 1 : 0,
  });
  expect(screen.getByTestId('right-edge-shadow')).toHaveStyle({
    opacity: right ? 1 : 0,
  });
}

it('has a shadow at each edge that hides something', async () => {
  const scrollTo = await renderRow(500);
  expectShadows({ left: false, right: true });
  await scrollTo(100);
  expectShadows({ left: true, right: true });
  await scrollTo(200);
  expectShadows({ left: true, right: false });
});

it('has no shadows when everything fits', async () => {
  await renderRow(300);
  expectShadows({ left: false, right: false });
});
