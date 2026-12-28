import type { SearchResult } from '@personal-assistant/api-client';
import { expect, it } from 'vitest';
import { resultStates, toFoundItems, toSearch } from './search';

const labels = (outcome: string | null, archivedAt: string | null = null) =>
  resultStates({
    outcome: outcome as SearchResult['outcome'],
    archivedAt,
  }).map(({ label }) => label);

it('says how a result has ended', () => {
  expect(labels(null)).toEqual([]);
  expect(labels('done')).toEqual(['Done']);
  expect(labels('not_doing', '2026-07-01T09:00:00Z')).toEqual([
    'Not doing',
    'Archived',
  ]);
});

it('leaves out an outcome added to the API later', () => {
  expect(labels('postponed')).toEqual([]);
});

it('ignores spaces around what was typed', () => {
  expect(toSearch('  paint ')).toEqual({ text: 'paint' });
  expect(toSearch('   ')).toBeNull();
});

it('marks similar results', () => {
  const item = { id: '1', title: 'Paint' } as SearchResult;
  expect(toFoundItems({ items: [item], total: 9, isFuzzy: true })).toEqual({
    items: [{ ...item, isSimilar: true }],
    total: 9,
  });
});
