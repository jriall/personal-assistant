import {
  CODE_BLOCK,
  escapeUnsupported,
  INLINE_CODE,
} from '@personal-assistant/shared';

// The Android editor removes the backticks around inline code. So it is given
// inline code as plain text, which shows with its backticks, and that is turned
// back into code when saving.

// An invisible character, a word joiner. It tells apart what looks the same in
// the editor: a line break from a typed <br>, and a lone backtick from code.
const MARK = '\u2060';
const MARKED_BREAK = `<${MARK}br>`;

const NEEDS_ESCAPE = new RegExp(
  [
    // Code blocks and escaped characters come first, because they stay the same.
    CODE_BLOCK,
    // Backticks without a pair. The other pattern for them is after code.
    String.raw`(?<escapedTick>\\\x60)`,
    /\\[\s\S]/.source,
    `(?<code>${INLINE_CODE})`,
    '(?<lineBreak><br>)',
    // The editor would read `_a_` in an address as italic.
    String.raw`(?<!<|\]\()(?<address>https?://(?![^\s<>]*\]\()[^\s<>\\\x60]*[^\s<>\\\x60_~*])`,
    '(?<tick>`)',
    // Only this editor reads `||` as hiding text, `&amp;` as a symbol, and
    // `[!NOTE]` as the kind of a quote.
    String.raw`(?<symbols>\|\||&(?=#?\w+;)|\[(?=!))`,
  ].join('|'),
  'gm',
);

const ESCAPED = new RegExp(
  [
    CODE_BLOCK,
    `(?<loneTick>\\\\\`)${MARK}`,
    `(?<!\`)(?<ticks>(?:\\\\\`)+)(?!\\\\\`|${MARK})(?<code>(?:\\\\[^\\n]|[^\\\\\\n${MARK}])*?)(?<!\`)\\k<ticks>(?!\\\\\`|${MARK})`,
    `(?<lineBreak>\\\\?${MARKED_BREAK})`,
    `(?<strayMark>${MARK})`,
    // Escapes would become part of an address, unless it is the text of a link.
    String.raw`(?<address>https?://(?![^\s<>]*\]\()(?:\\[_~]|[^\s<>\\])+)`,
    /\\[\s\S]/.source,
  ].join('|'),
  'gm',
);

const LINK = /(?<!\\)\[((?:\\.|[^\]\\])*)\]\((?:<[^>]*>|(?:\\.|[^()\s\\])*)\)/g;
/** Formatting around some of the text. A lone `*` is only text. */
const STYLES = /(?<!\\)(\*{1,3}|~~)(?![\s*~]).*?(?<![\s\\])\1/;

type Groups = Record<string, string | undefined>;

/** Markdown as the Android editor should be given it. */
export const toEditor = (markdown: string) =>
  escapeUnsupported(markdown).replace(NEEDS_ESCAPE, (match, ...rest) => {
    const { escapedTick, code, lineBreak, address, tick, symbols } = rest.at(
      -1,
    ) as Groups;
    if (escapedTick || tick) return `\\\`${MARK}`;
    if (lineBreak) return MARKED_BREAK;
    if (address) return address.replace(/[_~]/g, '\\$&');
    const text = symbols ?? code?.replace(/\n */g, ' ');
    return text ? text.replace(/[!-/:-@[-`{-~]/g, '\\$&') : match;
  });

/** Markdown to save, from what the Android editor wrote. */
export const fromEditor = (markdown: string) =>
  markdown.replace(ESCAPED, (match, ...rest) => {
    const { loneTick, ticks, code, lineBreak, strayMark, address } = rest.at(
      -1,
    ) as Groups;
    if (loneTick) return loneTick;
    if (lineBreak) return '<br>';
    if (strayMark) return '';
    if (address) return address.replace(/\\([_~])/g, '$1');
    if (!ticks || code === undefined) return match;
    // The editor makes links of addresses as they are typed.
    const text = code.replace(LINK, '$1');
    // Code cannot hold formatting, so the backticks stay as text.
    if (STYLES.test(text)) return match;
    const marks = ticks.replaceAll('\\', '');
    return marks + text.replace(/\\([!-/:-@[-`{-~])/g, '$1') + marks;
  });
