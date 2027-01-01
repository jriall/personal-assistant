// Decides whether something on Open Library is the same book as the user's. See
// .claude/rules/book-covers.md before changing any of it.

/** Letters that Unicode does not see as another letter with an accent. */
const LETTERS: Record<string, string> = {
  æ: 'ae',
  đ: 'd',
  ł: 'l',
  ø: 'o',
  œ: 'oe',
  ß: 'ss',
};

/** Makes text comparable, whatever its capitals, accents and punctuation. */
const fold = (text: string) =>
  text
    .normalize('NFD')
    .toLowerCase()
    .replace(/\p{M}/gu, '')
    .replace(/[æđłøœß]/g, (letter) => LETTERS[letter] ?? letter)
    .replace(/['‘’`]/g, '') // inside a word, so "Ender’s" is one
    .replaceAll('&', ' and ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/**
 * A title without its subtitle, which starts at a colon, a bracket or a dash
 * with spaces around it. Keeps the whole title if nothing would be left.
 */
export function shortTitle(title: string): string {
  const [start = ''] = title.split(/:|[([{]|\s[-–—]\s/, 1);
  return start.trim() || title.trim();
}

const foldTitle = (title: string) =>
  fold(shortTitle(title)).replace(/^(the|a|an) (?=.)/, '');

export function isSameTitle(one: string, other: string): boolean {
  const title = foldTitle(one);
  return title !== '' && title === foldTitle(other);
}

/** The first of the authors that the user wrote, such as "Ann Lee and Bo Ek". */
export const firstAuthor = (authors: string): string =>
  authors.split(/[,;&]|\sand\s/i, 1)[0]?.trim() || authors.trim();

function readName(name: string) {
  const words = fold(name)
    .split(' ')
    .filter((word) => !/^(jr|sr|ii|iii|iv)$/.test(word));
  return {
    initial: words[0]?.[0],
    surname: words.at(-1),
    isSurnameOnly: words.length === 1,
  };
}

/** Whether the first of the user's authors could be one of these people. */
export function isSameAuthor(authors: string, people: string[]): boolean {
  const author = readName(firstAuthor(authors));
  if (!author.surname) return false;
  return people.map(readName).some(
    (person) =>
      person.surname === author.surname &&
      // The user may have written only a surname, which is then enough.
      (author.isSurnameOnly || person.initial === author.initial),
  );
}

/** The shape of the front of a book. Those of audiobooks are square. */
export const isCoverShape = ({
  width,
  height,
}: {
  width: number;
  height: number;
}): boolean => width >= 150 && width / height >= 0.55 && width / height <= 0.85;
