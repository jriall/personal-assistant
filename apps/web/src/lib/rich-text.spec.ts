// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { createEditor, getMarkdown } from './rich-text';

/** What is saved after opening a description and changing something else. */
const roundTrip = (markdown: string) =>
  getMarkdown(createEditor('Description', markdown));

type Block = ReturnType<typeof createEditor>['document'][number];

const textOf = (blocks: Block[]): string =>
  blocks
    .map(({ content, children }) => {
      const own = (Array.isArray(content) ? content : [])
        .flatMap((part) => (part.type === 'link' ? part.content : [part]))
        .map((part) => ('text' in part ? part.text : ''))
        .join('');
      return [own, textOf(children)].filter(Boolean).join('\n');
    })
    .join('\n');

/** What the owner sees. */
const shown = (markdown: string) =>
  textOf(createEditor('Description', markdown).document).trim();

describe('rich text', () => {
  it.each([
    ['headings', '# One\n\n## Two\n\n### Three'],
    ['text styles', '**bold** *italic* ~~struck~~ `code`'],
    ['links', '[a site](https://example.com/a?b=1)'],
    ['bullet lists', '* a\n* b\n  * c\n    * d'],
    ['numbered lists', '1. a\n2. b\n   1. c'],
    ['lists that start later', '3. a\n4. b'],
    ['checklists', '* [ ] a\n* [x] b\n  * [ ] c'],
    ['quotes', '> a wise thing'],
    ['code blocks', '```js\nconst a = "<b>";\n\n--- | ---\n```'],
    ['line breaks', 'one\\\ntwo'],
    ['paragraphs', 'one\n\ntwo'],
    ['symbols', '5 \\* 3 and snake\\_case \\<b> a < b & c'],
    ['nothing', ''],
  ])('keeps %s unchanged', (_, markdown) => {
    expect(roundTrip(markdown)).toBe(markdown);
  });

  it.each([
    ['generic types', 'Use List<string> & <Foo>'],
    ['HTML', '<div onclick="alert(1)">hello</div>'],
    ['comments', '<!-- note --> hello'],
    ['HTML inside code', '`<b>` and <i>'],
    ['images', '![A cat](https://example.com/cat.png)'],
    ['dividing lines', 'above\n\n---\n\nbelow'],
    ['tables', '| a | b |\n| --- | --- |\n| 1 | 2 |'],
    ['an unfinished code block', '```\n<b>'],
    ['stray backticks', 'a ` tick\n\nList<string> x\n\nb ` tick'],
    ['stray backticks in a list', '* a ` tick\n* List<string> ` x'],
    ['inline code that looks like a block', '```npm i``` then\n\nList<string>'],
    ['tables in quotes', '> | a | b |\n> | --- | --- |\n> | 1 | 2 |'],
    ['dividing lines in quotes', '> a\n>\n> ---\n>\n> b'],
    ['headings and lists in quotes', '> # h\n> * x\n> * y\n> 1. z'],
    ['paragraphs in quotes', '> a\n>\n> b'],
    ['code in quotes', '> ```\n> List<string>\n> ```'],
    ['quotes in quotes', '> a\n> > b'],
    ['app links', 'see [a page](notion://x/y) now'],
    ['unsafe links', '[click](javascript:alert(1))'],
  ])('loses no words or symbols from %s', (_, markdown) => {
    const words = (text: string) => text.match(/[^\s`]+/g);
    const expected = markdown
      // The address of an image becomes that of a link.
      .replace('[A cat](https://example.com/cat.png)', 'A cat')
      // These mark a quote or a list, which are supported.
      .replace(/^(> ?|\* )/gm, '');
    expect(words(shown(markdown))).toEqual(words(expected));
    const saved = roundTrip(markdown);
    expect(shown(saved)).toBe(shown(markdown));
    expect(roundTrip(saved)).toBe(saved);
  });

  it.each([
    '[click](javascript:alert(1))',
    '[click](JaVaScRiPt:alert(1))',
    '[click](data:text/html,<script>alert(1)</script>)',
    '[click](vbscript:x)',
  ])('does not make a link of %s', (markdown) => {
    const editor = createEditor('Description', markdown);
    expect(JSON.stringify(editor.document)).not.toContain('"link"');
  });

  it.each(['* [ ]', '* [x]', '* [ ] a\n* [ ]\n* [ ] b', '* [ ] a\n  * [ ]'])(
    'keeps empty checklist items in %j',
    (markdown) => {
      const editor = createEditor('Description', markdown);
      const [first] = editor.document;
      expect(first?.type).toBe('checkListItem');
      expect(JSON.stringify(editor.document)).not.toContain('"text":"[');
      expect(getMarkdown(editor).replace(/ +$/gm, '')).toBe(markdown);
    },
  );

  it('never creates elements from HTML', () => {
    const editor = createEditor(
      'Description',
      '<img src=x onerror=alert(1)>\n\n<script>alert(1)</script>',
    );
    const html = editor.blocksToHTMLLossy(editor.document);
    expect(html).not.toMatch(/<(img|script)/);
  });

  it('cannot undo loading', () => {
    const editor = createEditor('Description', 'text');
    editor.undo();
    expect(getMarkdown(editor)).toBe('text');
  });
});
