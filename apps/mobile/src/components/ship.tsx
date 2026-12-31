import { shipOfTheDay, type ShipName } from '@personal-assistant/shared';
import { Image, View, type ImageSourcePropType } from 'react-native';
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

// These have a sky of their own: the drawing of Endurance is bright, and those
// made from models fade into the colour of the page.
const withSky: ShipName[] = [
  'golden-hind',
  'cutty-sark',
  'endeavour',
  'endurance',
  'hms-beagle',
  'hms-surprise',
  'hms-victory',
];

// The same moonlight as in the web app's ship.module.css. Without it, black
// hulls and rigging would be lost against the background.
const GLOW =
  'radial-gradient(closest-side, rgba(150, 172, 190, 0.6), rgba(150, 172, 190, 0.42) 45%, rgba(150, 172, 190, 0.14) 78%, rgba(150, 172, 190, 0))';

/**
 * The day's ship under sail. Decorative, so screen readers skip it. Made in
 * apps/web/scripts, by record-ship.ts from a model or draw-still-ships.ts from
 * the web app's drawing.
 */
export function Ship() {
  const name = shipOfTheDay(useToday());
  return (
    <View
      className="w-full max-w-md"
      style={!withSky.includes(name) && { backgroundImage: GLOW }}
    >
      <Image
        source={ships[name]}
        accessible={false}
        resizeMode="contain"
        // Fits the tallest of them, which are those made from models.
        className="aspect-[896/780] h-auto w-full"
      />
    </View>
  );
}
