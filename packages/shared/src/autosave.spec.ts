import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Autosave } from './autosave';

/** Each save waits until the test finishes it. */
function setUp({ canRetry = true } = {}) {
  const saves: {
    value: string;
    succeed: () => Promise<void>;
    fail: () => Promise<void>;
  }[] = [];
  const onFailure = vi.fn<(error: Error) => void>();
  const settle = async () => {
    await vi.advanceTimersByTimeAsync(0);
  };
  const autosave = new Autosave({
    saved: 'old',
    canRetry: () => canRetry,
    onFailure,
    save: (value) =>
      new Promise<void>((resolve, reject) => {
        saves.push({
          value,
          succeed: () => (resolve(), settle()),
          fail: () => (reject(new Error('Offline')), settle()),
        });
      }),
  });
  const type = (text: string) => autosave.change(() => text);
  const values = () => saves.map(({ value }) => value);
  const save = (index: number) => {
    const found = saves[index];
    if (!found) throw new Error(`There was no save ${index}`);
    return found;
  };
  return { autosave, type, values, save, onFailure };
}

describe('Autosave', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('saves once, a second after typing stops', async () => {
    const { autosave, type, values, save } = setUp();
    type('a');
    await vi.advanceTimersByTimeAsync(900);
    type('ab');
    await vi.advanceTimersByTimeAsync(900);
    expect(values()).toEqual([]);
    await vi.advanceTimersByTimeAsync(100);
    expect(values()).toEqual(['ab']);
    expect(autosave.status.state).toBe('saving');
    expect(autosave.hasUnsaved).toBe(true);
    await save(0).succeed();
    expect(autosave.status.state).toBe('saved');
    expect(autosave.hasUnsaved).toBe(false);
  });

  it('reports a failure once, until the text changes', async () => {
    const { type, save, onFailure } = setUp();
    type('a');
    await vi.advanceTimersByTimeAsync(1000);
    await save(0).fail();
    await vi.advanceTimersByTimeAsync(2000);
    await save(1).fail();
    expect(onFailure).toHaveBeenCalledOnce();
    type('ab');
    await vi.advanceTimersByTimeAsync(1000);
    await save(2).fail();
    expect(onFailure).toHaveBeenCalledTimes(2);
  });

  it('does not save text that is unchanged', async () => {
    const { autosave, type, values } = setUp();
    type('old');
    await vi.runAllTimersAsync();
    expect(values()).toEqual([]);
    expect(autosave.hasUnsaved).toBe(false);
  });

  it('saves at once when flushed', () => {
    const { autosave, type, values } = setUp();
    type('a');
    void autosave.flush();
    expect(values()).toEqual(['a']);
  });

  it('saves text typed during a save only after it finishes', async () => {
    const { autosave, type, values, save } = setUp();
    type('a');
    void autosave.flush();
    type('ab');
    type('abc');
    void autosave.flush();
    await vi.advanceTimersByTimeAsync(5000);
    expect(values()).toEqual(['a']);
    expect(autosave.latest).toBe('abc');
    await save(0).succeed();
    expect(values()).toEqual(['a', 'abc']);
    await save(1).succeed();
    expect(autosave.hasUnsaved).toBe(false);
  });

  it('saves again when text returns to its old value during a save', async () => {
    const { autosave, type, values, save } = setUp();
    type('a');
    void autosave.flush();
    type('old');
    await save(0).succeed();
    expect(values()).toEqual(['a', 'old']);
  });

  it('keeps the text after a failure and tries again', async () => {
    const { autosave, type, values, save } = setUp();
    type('a');
    void autosave.flush();
    await save(0).fail();
    expect(autosave.status.state).toBe('failed');
    expect(autosave.latest).toBe('a');
    await vi.advanceTimersByTimeAsync(2000);
    await save(1).fail();
    await vi.advanceTimersByTimeAsync(4999);
    expect(values()).toEqual(['a', 'a']);
    await vi.advanceTimersByTimeAsync(1);
    await save(2).succeed();
    expect(autosave.status.state).toBe('saved');
    await vi.runAllTimersAsync();
    expect(values()).toHaveLength(3);
  });

  it('after a failure, saves what was typed since', async () => {
    const { type, autosave, values, save } = setUp();
    type('a');
    void autosave.flush();
    type('ab');
    await save(0).fail();
    await vi.advanceTimersByTimeAsync(1000);
    expect(values()).toEqual(['a', 'ab']);
  });

  it('waits for a change if trying again cannot work', async () => {
    const { autosave, type, values, save } = setUp({ canRetry: false });
    type('a');
    void autosave.flush();
    await save(0).fail();
    await vi.runAllTimersAsync();
    expect(values()).toEqual(['a']);
    expect(autosave.hasUnsaved).toBe(true);
    type('ab');
    await vi.runAllTimersAsync();
    expect(values()).toEqual(['a', 'ab']);
  });

  it('takes a value saved elsewhere, unless there is unsaved text', () => {
    const { autosave, type } = setUp();
    autosave.accept('newer');
    expect(autosave.latest).toBe('newer');
    type('mine');
    autosave.accept('newest');
    expect(autosave.latest).toBe('mine');
  });

  it('knows what is stored after changing back to the old text', async () => {
    const { autosave, type, values, save } = setUp();
    autosave.accept('- a', '* a');
    type('* a');
    await autosave.flush();
    expect(values()).toEqual([]);
    expect(autosave.stored).toBe('- a');
    type('* b');
    void autosave.flush();
    await save(0).succeed();
    expect(autosave.stored).toBe('* b');
  });
});
