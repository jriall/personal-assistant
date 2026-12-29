import {
  Easing,
  FadeIn,
  FadeInLeft,
  FadeInRight,
  FadeOut,
  LinearTransition,
  SlideOutRight,
} from 'react-native-reanimated';

// Fades take 150 ms, movement 200 ms, and what crosses the screen 250 ms. These
// follow the phone's reduced motion setting by themselves, but transitions and
// animations in styles do not.
export const easeOut = Easing.out(Easing.cubic);
export const fadeIn = FadeIn.duration(150);
export const fadeOut = FadeOut.duration(150);
/** Slides into place after something else enters or leaves. */
export const slide = LinearTransition.duration(200);
/** Quickest at first, so it is mostly gone before the next row covers it. */
export const slideAway = SlideOutRight.duration(250).easing(easeOut);
/** Fades in while moving a short way, to where a later or earlier view goes. */
export const fromRight = FadeInRight.duration(200).easing(easeOut);
export const fromLeft = FadeInLeft.duration(200).easing(easeOut);
