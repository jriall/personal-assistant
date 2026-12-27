import { fromEditor, toEditor } from './editor-markdown';

// The package does not publish the editor's own reader and writer, which are the
// same on Android and the web. Testing with them shows whether a new version
// still keeps every format.
let mockEngine: unknown = null;
jest.mock(
  '../../node_modules/react-native-enriched-markdown/lib/module/web/parseMarkdown.js',
  () => ({ getLoadedModule: () => mockEngine }),
);

type Parsed = {
  plainText: string;
  formattingRanges: object[];
  blockRanges: object[];
};
const library =
  '../../node_modules/react-native-enriched-markdown/lib/module/web';
const { parseWithCore, serializeWithCore } = jest.requireActual<{
  parseWithCore: (markdown: string) => Parsed;
  serializeWithCore: (
    text: string,
    formatting: object[],
    blocks: object[],
  ) => string;
}>(`${library}/input/formatting/inputCore.js`);

beforeAll(async () => {
  const { default: load } = jest.requireActual<{
    default: () => Promise<unknown>;
  }>(`${library}/wasm/md4c.js`);
  mockEngine = await load();
});

const open = (markdown: string) => parseWithCore(toEditor(markdown));

/** What is saved after opening a description and changing something else. */
const roundTrip = (markdown: string) => {
  const { plainText, formattingRanges, blockRanges } = open(markdown);
  return fromEditor(
    serializeWithCore(plainText, formattingRanges, blockRanges),
  );
};

describe('the Android editor', () => {
  // Written as the web editor writes them, apart from the bullets.
  it.each([
    ['headings', '# One\n\n## Two\n\n### Three'],
    ['text styles', '**bold** *italic* ~~struck~~ `code`'],
    ['links', '[a site](https://example.com/a?b=1)'],
    ['bullet lists', '- a\n- b\n  - c\n    - d'],
    ['numbered lists', '1. a\n2. b\n   1. c'],
    ['checklists', '- [ ] a\n- [x] b\n  - [ ] c'],
    ['quotes', '> a wise thing\n\nafter'],
    ['code blocks', '```js\nconst a = "<b>" || `c`;\n\n--- | ---\n```'],
    ['line breaks in a list', '- one<br>two\n- three'],
    ['paragraphs', 'one\n\ntwo'],
    ['symbols', '5 \\* 3 and snake\\_case \\<b>'],
    ['code with symbols', 'use `a*b_c*` and `<b>` or `a \\| b`'],
    ['code with backticks', 'use ``a`b`` now'],
    ['code in a list', '- [ ] run `pnpm test`'],
    ['code that looks like an entity', '`&lt;` and `a && b`'],
    ['plain addresses', 'see https://e.com/a_b_c/_d_/~e?f_g=1&h=2 now'],
    ['addresses with a bracket', 'see [this](<https://e.com/a)>) now'],
    ['a <br> that was typed', '- a \\<br> tag'],
    ['a stray backtick before code', 'a \\` b `c` d'],
    ['stray backticks in a list', '- [ ] one \\`\n- [x] two \\`'],
    ['stray backticks around a heading', '# a \\` b\n\ntext \\` c'],
    ['labels in quotes', '> \\[!NOTE\\]\n> hi'],
    ['styles after a line break', '~~a~~<br>~~b~~'],
    ['nothing', ''],
  ])('keeps %s unchanged', (_, markdown) => {
    expect(roundTrip(markdown)).toBe(markdown);
  });

  // Written as plain text, before the app had an editor.
  it.each([
    ['dividing lines', 'above\n\n---\n\nbelow'],
    ['tables', '| a | b |\n| --- | --- |\n| 1 | 2 |'],
    ['images', '![A cat](https://example.com/cat.png)'],
    ['HTML', '<div onclick="x">hello</div> List<string>'],
    ['double bars', 'a ||b|| c'],
    ['the name of a symbol', 'write &amp; or &#38; here'],
    ['stray backticks', 'a ` tick'],
    ['an unfinished code block', '```\n<b> `x`'],
  ])('shows %s as written, and keeps them', (_, markdown) => {
    const words = (text: string) => text.match(/[^\s`\u2060]+/g);
    const { plainText } = open(markdown);
    // The address of an image becomes that of a link, as on the web.
    const expected = markdown.replace(/\[(.+)\]\(.+\)/, '$1');
    expect(words(plainText)).toEqual(words(expected));
    const saved = roundTrip(markdown);
    expect(open(saved).plainText).toBe(plainText);
    expect(roundTrip(saved)).toBe(saved);
  });

  it.each([
    ['- [ ] one `\n- [x] two `', '- [ ] one \\`\n- [x] two \\`'],
    ['# a ` b\ntext ` c', '# a \\` b\ntext \\` c'],
    ['> [!NOTE]\n> hi', '> \\[!NOTE\\]\n> hi'],
  ])('keeps every line of %j', (markdown, saved) => {
    expect(roundTrip(markdown)).toBe(saved);
  });

  it('keeps line breaks, in a way that the web editor reads the same', () => {
    expect(roundTrip('one\\\ntwo')).toBe('one\ntwo');
  });

  it('shows inline code with its backticks', () => {
    expect(open('run `a_b_c` now').plainText).toBe('run `a_b_c` now');
  });

  it('keeps code with an address or formatting in it as it was typed', () => {
    const link = '[https://e.com/a\\_b](https://e.com/a_b)';
    expect(fromEditor('\\`curl ' + link + ' -o\\`')).toBe(
      '`curl https://e.com/a_b -o`',
    );
    expect(fromEditor('\\`a **b**\\`')).toBe('\\`a **b**\\`');
  });

  it('saves backticks that were typed as inline code', () => {
    expect(fromEditor('run \\`npm \\*\\` now, and a \\` tick')).toBe(
      'run `npm *` now, and a \\` tick',
    );
  });
});
