import { act, renderHook } from '@testing-library/react-native';
import { findNewIds, useNewIds } from '@/hooks/use-new-ids';

const find = (before: string, after: string) =>
  findNewIds([...before], [...after]).join('');

it('finds what has joined a list, but not its next page', () => {
  expect(find('abc', 'axbc')).toBe('x');
  expect(find('abc', 'abcx')).toBe('x');
  expect(find('abc', 'xbcy')).toBe('xy');
  expect(find('', 'xy')).toBe('xy');
  expect(find('abc', 'abcxy')).toBe('');
  expect(find('abc', 'ca')).toBe('');
});

describe('useNewIds', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  type Props = { ids?: string; shownKey?: string };
  const renderIds = (initialProps: Props) =>
    renderHook(
      ({ ids, shownKey = 'inbox' }: Props) =>
        useNewIds(
          ids === undefined ? undefined : [...ids].map((id) => ({ id })),
          shownKey,
        ),
      { initialProps },
    );

  it('forgets them after a moment', async () => {
    const { result, rerender } = await renderIds({ ids: 'ab' });
    expect(result.current).toEqual([]);
    await rerender({ ids: 'xab' });
    expect(result.current).toEqual(['x']);
    await act(async () => jest.advanceTimersByTime(500));
    expect(result.current).toEqual([]);
  });

  it('finds none when a list loads or is replaced', async () => {
    const { result, rerender } = await renderIds({});
    await rerender({ ids: 'ab' });
    expect(result.current).toEqual([]);
    await rerender({ ids: 'cd', shownKey: 'next' });
    expect(result.current).toEqual([]);
  });
});
