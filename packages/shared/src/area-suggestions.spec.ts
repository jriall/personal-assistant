import type { Area } from '@personal-assistant/api-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AreaSuggestions, findSuggestedArea } from './area-suggestions';

/** Each request waits until the test answers it. */
function setUp() {
  const requests: {
    title: string;
    answer: (areaId: string | null) => Promise<void>;
    fail: () => Promise<void>;
  }[] = [];
  const settle = async () => {
    await vi.advanceTimersByTimeAsync(0);
  };
  const onChange = vi.fn<(areaId: string | null) => void>();
  const suggestions = new AreaSuggestions({
    onChange,
    ask: (title) =>
      new Promise((resolve, reject) => {
        requests.push({
          title,
          answer: (areaId) => (resolve(areaId), settle()),
          fail: () => (reject(new Error('Offline')), settle()),
        });
      }),
  });
  const request = (index: number) => {
    const found = requests[index];
    if (!found) throw new Error(`There was no request ${index}`);
    return found;
  };
  /** Types, and waits for long enough to ask. */
  const type = async (title: string) => {
    suggestions.update(title, true);
    await vi.advanceTimersByTimeAsync(600);
  };
  const titles = () => requests.map(({ title }) => title);
  return { suggestions, onChange, request, type, titles };
}

describe('AreaSuggestions', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('asks once, 600 ms after typing stops, without the spaces around it', async () => {
    const { suggestions, titles, request, onChange } = setUp();
    suggestions.update('Mow', true);
    await vi.advanceTimersByTimeAsync(599);
    suggestions.update(' Mow lawn ', true);
    await vi.advanceTimersByTimeAsync(599);
    expect(titles()).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(titles()).toEqual(['Mow lawn']);
    await request(0).answer('garden');
    expect(onChange.mock.calls).toEqual([['garden']]);
  });

  it('does not ask about a title that is too short', async () => {
    const { type, titles } = setUp();
    await type(' ab ');
    expect(titles()).toEqual([]);
  });

  it('keeps waiting when something else in the form changes', async () => {
    const { suggestions, titles } = setUp();
    suggestions.update('Mow lawn', true);
    await vi.advanceTimersByTimeAsync(400);
    suggestions.update('Mow lawn', true);
    await vi.advanceTimersByTimeAsync(200);
    suggestions.update('Mow lawn ', true);
    await vi.advanceTimersByTimeAsync(600);
    expect(titles()).toEqual(['Mow lawn']);
  });

  it('keeps a suggestion until the new title is answered', async () => {
    const { suggestions, type, request } = setUp();
    await type('Mow lawn');
    await request(0).answer('garden');
    await type('Mow lawn at work');
    expect(suggestions.areaId).toBe('garden');
    await request(1).answer('work');
    expect(suggestions.areaId).toBe('work');
    await type('Mow lawn at');
    await request(2).answer(null);
    expect(suggestions.areaId).toBeNull();
  });

  it('removes the suggestion when the title becomes too short', async () => {
    const { suggestions, type, request } = setUp();
    await type('Mow lawn');
    await request(0).answer('garden');
    suggestions.update('M', true);
    expect(suggestions.areaId).toBeNull();
  });

  it('ignores the answer to an older title, whenever it arrives', async () => {
    const { suggestions, type, request } = setUp();
    await type('Mow lawn');
    await type('Send report');
    await request(1).answer('work');
    await request(0).answer('garden');
    expect(suggestions.areaId).toBe('work');

    await type('Mow lawn');
    suggestions.update('Mow lawns', true);
    await request(2).answer('garden');
    expect(suggestions.areaId).toBe('work');
  });

  it('does not ask again about the title that was answered', async () => {
    const { suggestions, type, request, titles } = setUp();
    await type('Mow lawn');
    await request(0).answer('garden');
    suggestions.update('Mow lawns', true);
    await type('Mow lawn');
    expect(titles()).toEqual(['Mow lawn']);
    expect(suggestions.areaId).toBe('garden');
  });

  it('does not ask again when a title is changed back while waiting', async () => {
    const { suggestions, type, request, titles } = setUp();
    await type('Mow lawn');
    suggestions.update('Mow lawns', true);
    suggestions.update('Mow lawn', true);
    await request(0).answer('garden');
    expect(suggestions.areaId).toBe('garden');
    await vi.advanceTimersByTimeAsync(600);
    expect(titles()).toEqual(['Mow lawn']);
  });

  it('sends and shows nothing while a project or area is chosen', async () => {
    const { suggestions, type, request, titles } = setUp();
    suggestions.update('Mow lawn', false);
    await vi.advanceTimersByTimeAsync(600);
    suggestions.update('Mow lawn', true);
    suggestions.update('Mow lawn', false);
    await vi.advanceTimersByTimeAsync(600);
    expect(titles()).toEqual([]);

    await type('Mow lawn');
    suggestions.update('Mow lawn', false);
    await request(0).answer('garden');
    expect(suggestions.areaId).toBeNull();

    await type('Mow lawn');
    await request(1).answer('garden');
    suggestions.update('Mow lawn', false);
    expect(suggestions.areaId).toBeNull();
    // Such as when the project is removed again.
    suggestions.update('Mow lawn', true);
    expect(suggestions.areaId).toBe('garden');
    expect(titles()).toHaveLength(2);
  });

  it('treats a failure as no suggestion', async () => {
    const { suggestions, type, request } = setUp();
    await type('Mow lawn');
    await request(0).answer('garden');
    await type('Mow lawns');
    await request(1).fail();
    expect(suggestions.areaId).toBeNull();
  });

  it('can be stopped and started again', async () => {
    const { suggestions, type, titles } = setUp();
    suggestions.update('Mow lawn', true);
    suggestions.stop();
    await vi.advanceTimersByTimeAsync(600);
    expect(titles()).toEqual([]);
    await type('Mow lawn');
    expect(titles()).toEqual(['Mow lawn']);
  });
});

it('only finds an area that is in the list and not archived', () => {
  const garden = { id: 'garden', archivedAt: null } as Area;
  const old = { id: 'old', archivedAt: '2027-01-01T00:00:00Z' } as Area;
  expect(findSuggestedArea([garden, old], 'garden')).toBe(garden);
  expect(findSuggestedArea([garden, old], 'old')).toBeUndefined();
  expect(findSuggestedArea([garden, old], 'new')).toBeUndefined();
  expect(findSuggestedArea([garden, old], null)).toBeUndefined();
});
