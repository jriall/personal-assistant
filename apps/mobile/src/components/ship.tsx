import { shipOfTheDay, type ShipName } from '@personal-assistant/shared';
import { Image, type ImageSourcePropType } from 'react-native';
import { useToday } from '@/hooks/use-today';
import { cn } from '@/lib/utils';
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
 * The day's ship under sail. Decorative, so screen readers skip it. Made from a
 * model by apps/web/scripts/record-ship.ts, and fades into the colour of the
 * page.
 */
export function Ship({ className }: { className?: string }) {
  return (
    <Image
      testID="ship"
      source={ships[shipOfTheDay(useToday())]}
      accessible={false}
      resizeMode="contain"
      className={cn('aspect-[896/780] h-auto w-full max-w-md', className)}
    />
  );
}
