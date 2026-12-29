import { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';

// Fades take 150 ms and movement 200 ms. These follow the phone's reduced motion
// setting by themselves, but transitions and animations in styles do not.
export const fadeIn = FadeIn.duration(150);
export const fadeOut = FadeOut.duration(150);
/** Slides into place after something else enters or leaves. */
export const slide = LinearTransition.duration(200);
