import { RequestError } from './errors';
import { DESCRIPTION_MAX } from './tasks';

// Descriptions are Markdown. These rules were written for BlockNote, the web
// editor. The Android editor lacks the same formats, so it needs them too.
//
// Parts that name a group are strings, because the Android app's build takes the
// names out of regular expressions, and `source` then no longer has them.

/** A code block, which can be unfinished. */
export const CODE_BLOCK =
  '^ *(?<fence>```+(?=[^`\\n]*$)|~~~+)[\\s\\S]*?(?:^ *\\k<fence>[`~]* *$|(?![\\s\\S]))';

/** Inline code can continue on the next line, but not into another block. */
export const INLINE_CODE =
  '(?<!`)(?<ticks>`+)(?!`)(?:[^\\n]|(?<!^ *#{1,6} [^\\n]*)\\n(?! *(?:$|[-*+>#|]|\\d+[.)]|```|~~~)))*?(?<!`)\\k<ticks>(?!`)';

const START = /(?<=^ *)/.source;
const START_IN_QUOTE = /(?<=^ *> ?)/.source;
const PROTOCOLS = 'https?|ftps?|mailto|tel|callto|sms|cid|xmpp';

/** Formats that an editor would remove, found by where they start. */
const UNSUPPORTED = [
  // HTML, except <br>, which BlockNote writes where Markdown has no other way.
  // After `](` it is instead around the address of a link.
  /(?<!\]\()<(?!br>)(?=[a-z/!?])/.source,
  // An image.
  /!(?=\[)/.source,
  // A link that the editor would not open, such as one to another app.
  String.raw`\[(?=(?:\\.|[^\]\\\n])*\]\(\s*<?(?!(?:${PROTOCOLS}):)[a-z][a-z\d+.-]*:)`,
  // A dividing line, and the line below the headings of a table.
  `(?:${START}|${START_IN_QUOTE})` +
    String.raw`(?=(?<rule>[-*_]) *(?:\k<rule> *){2,}$|\|?[ :-]*-[ :-]*\|[ |:-]*$)`,
  // Any block inside a quote, which can only hold text.
  START_IN_QUOTE + /(?=(?:[-*+]|#{1,6}) |[>|]|```|~~~)/.source,
].join('|');

const NEEDS_CHANGE = new RegExp(
  [
    // Code and escaped characters come first, because they are left alone.
    CODE_BLOCK,
    INLINE_CODE,
    /\\[\s\S]/.source,
    `(?<unsupported>${UNSUPPORTED})`,
    `${START_IN_QUOTE}(?<number>${/\d+(?=[.)] )/.source})`,
    String.raw`(?<emptyTask>^ *(?:[-*+]|\d+[.)]) \[[ x]\]$)`,
  ].join('|'),
  'gim',
);

/**
 * Makes formats that the editor lacks show as they were written. Otherwise
 * BlockNote removes them, along with ordinary text such as `List<string>`.
 */
export const escapeUnsupported = (markdown: string) =>
  markdown.replace(NEEDS_CHANGE, (match, ...rest) => {
    const groups = rest.at(-1) as Record<string, string | undefined>;
    if (groups.unsupported !== undefined) return `\\${match}`;
    if (groups.number) return `${match}\\`;
    // BlockNote leaves out the space that it needs to read this again.
    if (groups.emptyTask) return `${match} `;
    return match;
  });

/** Refuses text that the API would, because editors cannot limit Markdown. */
export function checkDescriptionLength(
  markdown: string,
  max = DESCRIPTION_MAX,
) {
  if (markdown.length <= max) return;
  const count = (value: number) => value.toLocaleString('en-GB');
  throw new RequestError(
    `It has ${count(markdown.length)} characters, and the most is ${count(max)}.`,
    400,
  );
}
