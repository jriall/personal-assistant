// A cover fills the width of the page, and is cut off at the top and bottom.

/** What to ask first, because the app cannot bring a cover back. */
export const COVER_QUESTIONS = {
  remove: { title: 'Remove this cover?', confirm: 'Remove cover' },
  replace: { title: 'Replace this cover?', confirm: 'Replace cover' },
};
export const COVER_WARNING = 'This cannot be undone.';

/**
 * Whether to ask before a book's cover is replaced or removed. One from Open
 * Library can be chosen again, but a photo cannot. `current` is undefined until
 * it is known which it is.
 */
export const isOwnPhoto = (
  cover: { id: string } | null,
  current: number | null | undefined,
) => cover !== null && !current;

type Size = { width: number; height: number };

const limit = (position: number) => Math.min(100, Math.max(0, position));

/** One press of an arrow key. */
export const stepCover = (position: number, steps: number) =>
  limit(Math.round(position) + steps * 5);

/**
 * The position after dragging a cover down by a distance, which shows more of
 * its top. `space` is where it is shown. Round it only to save it, because
 * steps of 1% are large enough to see.
 */
export function dragCover(
  position: number,
  distance: number,
  cover: Size,
  space: Size,
) {
  const hidden = (space.width * cover.height) / cover.width - space.height;
  // A very wide one is cut off at its sides instead, so it cannot be moved.
  return hidden > 0 ? limit(position - (distance / hidden) * 100) : position;
}

/** A book's cover keeps its own shape, but is never higher than this. */
const BOOK_COVER_HEIGHT_MAX = 1.62;

/**
 * The shape of a book's cover, as width divided by height, and how much of its
 * space a very tall one fills. Without one, a cover is drawn in a usual shape.
 */
export function bookCoverShape(cover: Size | null) {
  const ratio = cover ? cover.width / cover.height : 2 / 3;
  return { ratio, width: Math.min(1, ratio * BOOK_COVER_HEIGHT_MAX) };
}

/** As many as the API accepts in one request. */
const LINKS_MAX = 100;

/**
 * Lets each cover on screen ask for its own link, and sends what is asked for at
 * the same moment as one request. Returns null for a cover that is not there.
 */
export function batchCoverLinks(
  load: (ids: string[]) => Promise<{ id: string; thumbnailUrl: string }[]>,
) {
  let waiting: { ids: Set<string>; urls: Promise<Map<string, string>> } | null =
    null;

  function startWaiting() {
    const ids = new Set<string>();
    const urls = new Promise<void>((resolve) => setTimeout(resolve, 0))
      .then(() => {
        waiting = null;
        const all = [...ids];
        const requests = [];
        for (let start = 0; start < all.length; start += LINKS_MAX) {
          requests.push(load(all.slice(start, start + LINKS_MAX)));
        }
        return Promise.all(requests);
      })
      .then(
        (answers) =>
          new Map(answers.flat().map((link) => [link.id, link.thumbnailUrl])),
      );
    return { ids, urls };
  }

  return async (id: string): Promise<string | null> => {
    waiting ??= startWaiting();
    const { ids, urls } = waiting;
    ids.add(id);
    return (await urls).get(id) ?? null;
  };
}
