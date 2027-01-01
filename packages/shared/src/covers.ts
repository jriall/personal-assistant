// A cover fills the width of the page, and is cut off at the top and bottom.

/** What to ask first, because the app cannot bring a cover back. */
export const COVER_QUESTIONS = {
  remove: { title: 'Remove this cover?', confirm: 'Remove cover' },
  replace: { title: 'Replace this cover?', confirm: 'Replace cover' },
};
export const COVER_WARNING = 'This cannot be undone.';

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
