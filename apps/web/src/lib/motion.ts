/** In milliseconds. Styles use the same, as Tailwind's own default or in globals.css. */
const FADE = 150;
const MOVE = 200;

/**
 * Animates an element from code, for what CSS cannot do. The rule for reduced
 * motion in globals.css does not reach these, so it is repeated here.
 */
function animate(
  element: Element,
  keyframes: Keyframe[],
  options: KeyframeAnimationOptions,
) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  element.animate(keyframes, { easing: 'ease-out', ...options });
}

export const fadeIn = (element: Element) =>
  animate(element, [{ opacity: 0 }, { opacity: 1 }], { duration: FADE });

/** Moves an element to where it already is, from where it was. */
export const slideFrom = (element: Element, from: string) =>
  // Added to a slide that has not finished, so that it does not jump.
  animate(element, [{ transform: from }, { transform: 'none' }], {
    duration: MOVE,
    composite: 'add',
  });
