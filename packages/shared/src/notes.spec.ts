import type { Project } from '@personal-assistant/api-client';
import { expect, it } from 'vitest';
import { findPlace, NO_PLACE } from './notes';
import { filterOptions } from './options';

const time = '2026-07-01T09:00:00.000Z';
const kitchen: Project = {
  id: '1',
  name: 'Kitchen',
  description: null,
  status: 'not_started',
  dueDate: null,
  areaId: null,
  archivedAt: null,
  createdAt: time,
  updatedAt: time,
};
const options = filterOptions('project', [kitchen], { hasNone: true });

it('offers a filter for what has no project', () => {
  expect(options).toEqual([
    { value: null, label: 'All projects' },
    { value: NO_PLACE, label: 'No project' },
    { value: '1', label: 'Kitchen' },
  ]);
});

it('ignores a filter that is not one of the choices', () => {
  expect(findPlace(options, '1')).toBe('1');
  expect(findPlace(options, NO_PLACE)).toBe(NO_PLACE);
  expect(findPlace(options, 'unknown')).toBeUndefined();
  expect(findPlace(options, null)).toBeUndefined();
});
