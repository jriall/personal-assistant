import { Image } from 'react-native';
import drawing from '../../assets/hms-surprise.webp';

/**
 * HMS Surprise under sail. Decorative, so screen readers skip it. Made from the
 * web app's drawing by apps/web/scripts/draw-still-hms-surprise.ts.
 */
export const HmsSurprise = () => (
  <Image
    source={drawing}
    accessible={false}
    resizeMode="contain"
    className="aspect-[864/752] h-auto w-full max-w-md"
  />
);
