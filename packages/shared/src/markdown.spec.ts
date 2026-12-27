import { describe, expect, it } from 'vitest';
import { checkDescriptionLength } from './markdown';
import { DESCRIPTION_MAX } from './tasks';

// The tests of each editor cover `escapeUnsupported`.
describe('checkDescriptionLength', () => {
  it('refuses only what the API would', () => {
    const longest = 'a'.repeat(DESCRIPTION_MAX);
    expect(() => checkDescriptionLength(longest)).not.toThrow();
    expect(() => checkDescriptionLength(`${longest}a`)).toThrow(
      'It has 20,001 characters, and the most is 20,000.',
    );
  });
});
