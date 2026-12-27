import { CODE_BLOCK, escapeUnsupported } from '@personal-assistant/shared';

// The Android editor removes the backticks around inline code. So it is given
// inline code as plain text, which shows with its backticks, and that is turned
// back into code when saving.

const NEEDS_ESCAPE = new RegExp(
  [
    // Code blocks and escaped characters come first, because they stay the same.
    CODE_BLOCK,
    /\\[\s\S]/.source,
    // The end of a paragraph also ends inline code.
    '(?<!`)(?<code>(?<ticks>`+)(?!`)(?:[^\\n]|\\n(?! *$))*?(?<!`)\\k<ticks>(?!`))',
    // Only this editor reads `||` as hiding text, and `&amp;` as a symbol.
    String.raw`(?<symbols>\|\||&(?=#?\w+;))`,
  ].join('|'),
  'gm',
);

const ESCAPED = new RegExp(
  [
    CODE_BLOCK,
    '(?<!`)(?<ticks>(?:\\\\`)+)(?!\\\\`)(?<code>(?:\\\\[^\\n]|[^\\\\\\n])*?)(?<!`)\\k<ticks>(?!\\\\`)',
    // How the web editor writes a line break inside a list item.
    String.raw`\\(?<lineBreak><br>)`,
    /\\[\s\S]/.source,
  ].join('|'),
  'gm',
);

type Groups = Record<string, string | undefined>;

/** Markdown as the Android editor should be given it. */
export const toEditor = (markdown: string) =>
  escapeUnsupported(markdown).replace(NEEDS_ESCAPE, (match, ...rest) => {
    const { code, symbols } = rest.at(-1) as Groups;
    const text = symbols ?? code?.replace(/\n */g, ' ');
    return text ? text.replace(/[!-/:-@[-`{-~]/g, '\\$&') : match;
  });

/** Markdown to save, from what the Android editor wrote. */
export const fromEditor = (markdown: string) =>
  markdown.replace(ESCAPED, (match, ...rest) => {
    const { ticks, code, lineBreak } = rest.at(-1) as Groups;
    if (lineBreak) return lineBreak;
    if (!ticks || code === undefined) return match;
    const marks = ticks.replaceAll('\\', '');
    return marks + code.replace(/\\([!-/:-@[-`{-~])/g, '$1') + marks;
  });
