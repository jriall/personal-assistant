const format = (options: Intl.DateTimeFormatOptions, now: Date) =>
  new Intl.DateTimeFormat('en-GB', options).format(now);

/**
 * A description with text from Claude at its end. What was there is kept exactly
 * as it was. The line that says who added it comes first, so that it is clear
 * where the text starts, and so that nothing in the text can hide it, such as a
 * code block that is never closed.
 */
export function withClaudeAddition(
  description: string | null,
  text: string,
  timeZone: string,
  now = new Date(),
): string {
  const day = format({ timeZone, dateStyle: 'long' }, now);
  const time = format({ timeZone, timeStyle: 'short' }, now);
  const addition = `*Added by Claude on ${day} at ${time}*\n\n${text}`;
  // An empty line, because Markdown joins lines without one between them.
  return description?.trim() ? `${description}\n\n${addition}` : addition;
}
