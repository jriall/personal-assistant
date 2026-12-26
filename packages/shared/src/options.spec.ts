import type { Area } from '@personal-assistant/api-client';
import { expect, it } from 'vitest';
import { filterOptions } from './options';

it('lists archived items last and says that they are archived', () => {
  const time = '2026-07-01T09:00:00.000Z';
  const area = { createdAt: time, updatedAt: time };
  const items: Area[] = [
    { ...area, id: '1', name: 'Old', archivedAt: time },
    { ...area, id: '2', name: 'Home', archivedAt: null },
  ];
  expect(filterOptions('area', items)).toEqual([
    { value: null, label: 'All areas' },
    { value: '2', label: 'Home' },
    { value: '1', label: 'Old (archived)' },
  ]);
});
