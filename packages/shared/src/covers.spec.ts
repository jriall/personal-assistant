import { expect, it, vi } from 'vitest';
import {
  batchCoverLinks,
  bookCoverShape,
  dragCover,
  isOwnPhoto,
  stepCover,
} from './covers';

it.each([
  [50, 1, 55],
  [50, -1, 45],
  [98, 1, 100],
  [3, -1, 0],
])('moves from %i by %i steps to %i', (position, steps, expected) => {
  expect(stepCover(position, steps)).toBe(expected);
});

// Shown 800 high in a space of 300, so 500 is hidden.
const cover = { width: 2400, height: 1600 };
const space = { width: 1200, height: 300 };

it.each([
  ['up', -50, 60],
  ['down', 50, 40],
  ['by less than one percent', 1, 49.8],
  ['past the top', 400, 0],
  ['past the bottom', -400, 100],
])('follows a drag %s', (_, distance, expected) => {
  expect(dragCover(50, distance, cover, space)).toBe(expected);
});

it('does not move a cover that is too wide to be cut off', () => {
  const wide = { width: 2400, height: 300 };
  expect(dragCover(50, 100, wide, space)).toBe(50);
});

it.each([
  ['has none', null, 2 / 3, 1],
  ['is usual', { width: 330, height: 500 }, 0.66, 1],
  ['is square', { width: 500, height: 500 }, 1, 1],
  ['is very tall', { width: 250, height: 500 }, 0.5, 0.81],
])(
  'keeps the shape of a book’s cover that %s',
  (_case, cover, ratio, width) => {
    const shape = bookCoverShape(cover);
    expect(shape.ratio).toBeCloseTo(ratio);
    expect(shape.width).toBeCloseTo(width);
    // Never higher than 1.62 times the space it has.
    expect(shape.width / shape.ratio).toBeLessThanOrEqual(1.621);
  },
);

it('asks for the links of many covers at once', async () => {
  const load = vi.fn((ids: string[]) =>
    Promise.resolve(
      ids
        .filter((id) => id !== 'gone')
        .map((id) => ({ id, thumbnailUrl: `link to ${id}` })),
    ),
  );
  const getLink = batchCoverLinks(load);
  expect(
    await Promise.all([getLink('a'), getLink('gone'), getLink('a')]),
  ).toEqual(['link to a', null, 'link to a']);
  expect(load.mock.calls).toEqual([[['a', 'gone']]]);
  await getLink('b');
  expect(load).toHaveBeenLastCalledWith(['b']);

  // More than the API accepts at once.
  load.mockClear();
  await Promise.all(Array.from({ length: 101 }, (_, id) => getLink(`${id}`)));
  expect(load.mock.calls.map(([ids]) => ids.length)).toEqual([100, 1]);
});

it('fails for each cover when the links cannot be loaded, then tries again', async () => {
  const load = vi.fn().mockRejectedValueOnce(new Error('Offline'));
  const getLink = batchCoverLinks(load);
  const both = await Promise.allSettled([getLink('a'), getLink('b')]);
  expect(both.map(({ status }) => status)).toEqual(['rejected', 'rejected']);
  load.mockResolvedValueOnce([{ id: 'a', thumbnailUrl: 'link' }]);
  expect(await getLink('a')).toBe('link');
});

it('asks before losing a photo, or what may be one', () => {
  const cover = { id: 'a' };
  expect(isOwnPhoto(cover, null)).toBe(true);
  expect(isOwnPhoto(cover, undefined)).toBe(true);
  expect(isOwnPhoto(cover, 101)).toBe(false);
  expect(isOwnPhoto(null, null)).toBe(false);
});
