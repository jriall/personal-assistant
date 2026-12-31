import type { Area } from '@personal-assistant/api-client';
import { expect, it } from 'vitest';
import { available, filterOptions, NONE, placeOptions } from './options';

const time = '2026-07-01T09:00:00.000Z';
const area = (id: string, name: string, archivedAt: string | null = null) => ({
  id,
  name,
  description: null,
  archivedAt,
  createdAt: time,
  updatedAt: time,
});
const items: Area[] = [
  area('1', 'Work'),
  area('2', 'Old', time),
  area('3', 'garden'),
  area('4', 'Home'),
  area('5', 'Ancient', time),
];
const garden = { value: '3', label: 'garden' };
const home = { value: '4', label: 'Home' };
const old = { value: '2', label: 'Old (archived)' };
const work = { value: '1', label: 'Work' };

it('offers places from A to Z, whatever their capitals', () => {
  expect(placeOptions(items)).toEqual([garden, home, work]);
  // The list that was given is shared, so its order must not change.
  expect(items[0]?.name).toBe('Work');
});

it('offers an archived place only where it is already chosen', () => {
  expect(placeOptions(items, ['2', '4'])).toEqual([garden, home, old, work]);
  expect(available(items, '2')).toEqual([NONE, garden, home, old, work]);
  expect(available(items)).toEqual([NONE, garden, home, work]);
});

it('filters by an archived place only while it is in use', () => {
  const all = { value: null, label: 'All areas' };
  expect(filterOptions('area', items)).toEqual([all, garden, home, work]);
  expect(filterOptions('area', items, { currentId: '2' })).toEqual([
    all,
    garden,
    home,
    old,
    work,
  ]);
});
