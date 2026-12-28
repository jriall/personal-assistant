const LENGTH = 160;
/** How much to show before the word that was found. */
const LEAD = 40;

/** Close to how the database compares text: without accents or capitals. */
const fold = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Markdown without its formatting, on one line. */
export const toPlainText = (markdown: string) =>
  markdown
    // The lines around a code block, but not the code.
    .replace(/^ *(?:```|~~~).*$/gm, '')
    // What starts a heading, quote, list item or checklist item.
    .replace(/^[ >]*(?:#{1,6} |(?:[-*+]|\d{1,9}[.)]) (?:\[[ xX]\] )?)?/gm, '')
    .replace(/<br>/g, ' ')
    // Links keep only their text.
    .replace(/\[([^[\]\n]*)\]\([^()\s]*\)/g, '$1')
    // Emphasis and code. A backslash keeps the next character as it is, and
    // underscores inside a word are not formatting.
    .replace(
      /\\([!-/:-@[-`{-~])|\*+|~~|`+|(?<![\p{L}\p{N}])_+|_+(?![\p{L}\p{N}])/gu,
      '$1',
    )
    .replace(/\s+/g, ' ')
    .trim();

/** The part of a description around the first of the words that it has. */
export function excerpt(markdown: string, words: string[]): string | null {
  const characters = [...toPlainText(markdown)];
  if (characters.length === 0) return null;

  // Removing accents can change the length, so note where each part came from.
  let folded = '';
  const origins: number[] = [];
  characters.forEach((character, index) => {
    const part = fold(character);
    folded += part;
    for (let i = 0; i < part.length; i++) origins.push(index);
  });
  const found = words
    .map((word) => folded.indexOf(fold(word)))
    .filter((index) => index >= 0);
  // It is missing if it was in the address of a link, for example.
  const match = found.length > 0 ? (origins[Math.min(...found)] ?? 0) : 0;

  let start = Math.max(0, match - LEAD);
  if (start > 0) {
    // Start with a whole word, if there is one before the match.
    const space = characters.indexOf(' ', start);
    if (space >= 0 && space < match) start = space + 1;
  }
  const end = start + LENGTH;
  const text = characters.slice(start, end).join('').trim();
  return `${start > 0 ? '…' : ''}${text}${end < characters.length ? '…' : ''}`;
}
