/** How far into a file to look. Some PDFs have other bytes at the start. */
const START = 1024;

/**
 * The files that can be added. Each is recognised by its content, because the
 * name and the type that an app claims can both be wrong. Nothing here may open
 * or convert a file, because that is how a harmful one would do harm. The apps
 * have a list of their own in `packages/shared/src/attachments.ts`.
 */
const TYPES = [
  {
    mimeType: 'application/pdf',
    ending: '.pdf',
    matches: (content: Buffer) =>
      content.subarray(0, START).includes('%PDF-', 0, 'latin1'),
  },
];

export const findType = (content: Buffer) =>
  TYPES.find(({ matches }) => matches(content));

/**
 * Makes sure that a name ends as its type does, so that a saved copy opens as
 * what it is, and never runs as a program.
 */
export const withEnding = (name: string, ending: string) =>
  name.toLowerCase().endsWith(ending) ? name : `${name}${ending}`;
