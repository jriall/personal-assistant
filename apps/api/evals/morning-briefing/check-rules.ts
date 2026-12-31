/** The prompt asks for this. The API allows more before it discards a briefing. */
const WORDS_MAX = 50;

/**
 * Which rules a briefing breaks, of those that code can test. Whether it is true
 * and useful has to be read. `sent` is what Claude was told about the day.
 */
export function findBrokenRules(briefing: string, sent: string): string[] {
  const broken: string[] = [];
  const words = briefing.split(/\s+/).length;
  if (words > WORDS_MAX) broken.push(`${words} words`);
  // It stays on the page all day. "Later than 11:30" is always true.
  const relative =
    /\b(now|later(?! (than|after|on))|tonight|this (morning|afternoon|evening))\b/i.exec(
      briefing,
    );
  if (relative) broken.push(`says "${relative[0]}"`);
  // Every time that it needs is in what it was told, except those that are over.
  const known = findTimes(sent.replace(/^Now: .*$/m, ''));
  const invented = findTimes(briefing).filter((time) => !known.includes(time));
  if (invented.length > 0) broken.push(`invented ${invented.join(', ')}`);
  if (/[!*#_`]|^\s*-|\p{Extended_Pictographic}/mu.test(briefing)) {
    broken.push('is not plain, calm text');
  }
  return broken;
}

/** With two digits for the hour, so that 9:00 and 09:00 are the same. */
const findTimes = (text: string) =>
  [...text.matchAll(/\b(\d{1,2}):(\d{2})\b/g)].map(
    ([, hour = '', minute = '']) => `${hour.padStart(2, '0')}:${minute}`,
  );
