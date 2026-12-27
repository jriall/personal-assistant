import { shipOfTheDay, type ShipName } from '@personal-assistant/shared';
import { Image, type ImageSourcePropType } from 'react-native';
import { useToday } from '@/hooks/use-today';
import cuttySark from '../../assets/ships/cutty-sark.webp';
import endeavour from '../../assets/ships/endeavour.webp';
import endurance from '../../assets/ships/endurance.webp';
import goldenHind from '../../assets/ships/golden-hind.webp';
import hmsBeagle from '../../assets/ships/hms-beagle.webp';
import hmsSurprise from '../../assets/ships/hms-surprise.webp';
import hmsVictory from '../../assets/ships/hms-victory.webp';

const ships: Record<ShipName, ImageSourcePropType> = {
  'cutty-sark': cuttySark,
  endeavour,
  endurance,
  'golden-hind': goldenHind,
  'hms-beagle': hmsBeagle,
  'hms-surprise': hmsSurprise,
  'hms-victory': hmsVictory,
};

/**
 * The day's ship under sail. Decorative, so screen readers skip it. Made from
 * the web app's drawings by apps/web/scripts/draw-still-ships.ts.
 */
export function Ship() {
  return (
    <Image
      source={ships[shipOfTheDay(useToday())]}
      accessible={false}
      resizeMode="contain"
      // Fits the tallest of them, HMS Endeavour.
      className="aspect-[16/15] h-auto w-full max-w-md"
    />
  );
}
