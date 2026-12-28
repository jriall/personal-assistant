import { describe, expect, it } from 'vitest';
import { excerpt, toPlainText } from './excerpt.js';

describe('toPlainText', () => {
  it.each([
    ['headings', '# Paint\n\n### Walls', 'Paint Walls'],
    ['emphasis', '**Farrow** & *Ball* ~~blue~~', 'Farrow & Ball blue'],
    ['underscores', '_Blue_ snake_case', 'Blue snake_case'],
    ['lists', '- One\n  - Two\n1. Three\n* Four', 'One Two Three Four'],
    ['checklists', '- [ ] Buy\n- [x] Paint', 'Buy Paint'],
    ['quotes', '> Quoted\n> text', 'Quoted text'],
    ['code', 'Run `ls`\n\n```sh\ncd /\n```', 'Run ls cd /'],
    ['links', 'See [the shop](https://example.com/a)', 'See the shop'],
    [
      'escaped characters',
      '2 \\* 3 \\_ List\\<string>',
      '2 * 3 _ List<string>',
    ],
    ['line breaks', 'One<br>two', 'One two'],
    ['ordinary punctuation', '2 - 1 (one) #1', '2 - 1 (one) #1'],
  ])('removes the formatting of %s', (_, markdown, text) => {
    expect(toPlainText(markdown)).toBe(text);
  });
});

describe('excerpt', () => {
  const filler = 'word '.repeat(100);

  it('returns all of a short description', () => {
    expect(excerpt('Blue for the **walls**', ['walls'])).toBe(
      'Blue for the walls',
    );
  });

  it('returns nothing for a description without text', () => {
    expect(excerpt(' \n', ['walls'])).toBeNull();
  });

  it('shows the text around the first match', () => {
    const text = excerpt(`${filler}walls ceiling ${filler}`, [
      'ceiling',
      'walls',
    ]);
    expect(text).toMatch(/^…word (word )*walls ceiling (word )*w?o?r?d?…$/);
    expect(text?.length).toBeLessThanOrEqual(162);
  });

  it('ignores accents and capitals, and keeps them in the result', () => {
    // The first letters are longer without their accents.
    const text = excerpt(`${'ệ '.repeat(100)}the CAFÉ`, ['café']);
    expect(text).toMatch(/^…(ệ )+the CAFÉ$/);
    expect(excerpt(`${filler}Café`, ['CAFE'])).toMatch(/Café$/);
  });

  it('shows the start if the match was in the formatting', () => {
    expect(excerpt(`[Shop](https://paint.test) ${filler}`, ['paint'])).toMatch(
      /^Shop word .*…$/,
    );
  });

  it('does not split an emoji', () => {
    expect(excerpt('😀'.repeat(300), ['a'])).toBe(`${'😀'.repeat(160)}…`);
  });
});
