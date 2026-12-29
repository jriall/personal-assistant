import { shipOfTheDay, today, type ShipName } from '@personal-assistant/shared';
import type { CSSProperties } from 'react';
import styles from '@/components/ship.module.css';
import cuttySark from '@/components/ships/cutty-sark.json';
import cuttySarkDrawing from '@/components/ships/cutty-sark.svg';
import endeavour from '@/components/ships/endeavour.json';
import endeavourDrawing from '@/components/ships/endeavour.svg';
import endurance from '@/components/ships/endurance.json';
import enduranceDrawing from '@/components/ships/endurance.svg';
import goldenHind from '@/components/ships/golden-hind.json';
import goldenHindDrawing from '@/components/ships/golden-hind.svg';
import hmsBeagle from '@/components/ships/hms-beagle.json';
import hmsBeagleDrawing from '@/components/ships/hms-beagle.svg';
import hmsSurprise from '@/components/ships/hms-surprise.json';
import hmsSurpriseDrawing from '@/components/ships/hms-surprise.svg';
import hmsVictory from '@/components/ships/hms-victory.json';
import hmsVictoryDrawing from '@/components/ships/hms-victory.svg';
import { cn } from '@/lib/utils';

type Layer = {
  id: string;
  motion: string;
  style: CSSProperties;
  shade?: string;
};
type Layout = { width: number; height: number; layers: Layer[] };

const source = (drawing: unknown) => (drawing as { src: string }).src;

// The drawings are only addresses here, so the browser loads just one of them.
const ships: Record<ShipName, Layout & { src: string }> = {
  'cutty-sark': { ...cuttySark, src: source(cuttySarkDrawing) },
  endeavour: { ...endeavour, src: source(endeavourDrawing) },
  endurance: { ...endurance, src: source(enduranceDrawing) },
  'golden-hind': { ...goldenHind, src: source(goldenHindDrawing) },
  'hms-beagle': { ...hmsBeagle, src: source(hmsBeagleDrawing) },
  'hms-surprise': { ...hmsSurprise, src: source(hmsSurpriseDrawing) },
  'hms-victory': { ...hmsVictory, src: source(hmsVictoryDrawing) },
};

/**
 * The day's ship under sail. Decorative, so it is hidden from screen readers.
 * Made by the scripts in illustrations/, where layers.py explains the layers.
 */
export function Ship() {
  const name = shipOfTheDay(today());
  const { width, height, layers, src } = ships[name];
  return (
    <div
      aria-hidden
      className={cn(
        'relative w-md max-w-full overflow-hidden',
        // Its drawing has a bright sky of its own.
        name !== 'endurance' && styles.glow,
      )}
      style={{ aspectRatio: `${width} / ${height}` }}
    >
      {layers.map(({ id, motion, style, shade }) => (
        <div
          key={id}
          className={cn(styles.layer, styles[motion])}
          style={style}
        >
          <img src={`${src}#${id}`} alt="" />
          {shade && (
            <img src={`${src}#${shade}`} alt="" className={styles.shade} />
          )}
        </div>
      ))}
    </div>
  );
}
