import { shipOfTheDay, today, type ShipName } from '@personal-assistant/shared';
import type { CSSProperties } from 'react';
import styles from '@/components/ship.module.css';
import endurance from '@/components/ships/endurance.json';
import enduranceDrawing from '@/components/ships/endurance.svg';
import { cn } from '@/lib/utils';

type Layer = {
  id: string;
  motion: string;
  style: CSSProperties;
  shade?: string;
};
type Layout = { width: number; height: number; layers: Layer[] };

const source = (drawing: unknown) => (drawing as { src: string }).src;

// Recorded from the models in illustrations/models, which will replace the
// drawings one at a time.
const videos = {
  'cutty-sark': {
    still: new URL('./ships/cutty-sark.webp', import.meta.url).href,
    av1: new URL('./ships/cutty-sark.av1.mp4', import.meta.url).href,
    h264: new URL('./ships/cutty-sark.h264.mp4', import.meta.url).href,
  },
  endeavour: {
    still: new URL('./ships/endeavour.webp', import.meta.url).href,
    av1: new URL('./ships/endeavour.av1.mp4', import.meta.url).href,
    h264: new URL('./ships/endeavour.h264.mp4', import.meta.url).href,
  },
  'golden-hind': {
    still: new URL('./ships/golden-hind.webp', import.meta.url).href,
    av1: new URL('./ships/golden-hind.av1.mp4', import.meta.url).href,
    h264: new URL('./ships/golden-hind.h264.mp4', import.meta.url).href,
  },
  'hms-beagle': {
    still: new URL('./ships/hms-beagle.webp', import.meta.url).href,
    av1: new URL('./ships/hms-beagle.av1.mp4', import.meta.url).href,
    h264: new URL('./ships/hms-beagle.h264.mp4', import.meta.url).href,
  },
  'hms-surprise': {
    still: new URL('./ships/hms-surprise.webp', import.meta.url).href,
    av1: new URL('./ships/hms-surprise.av1.mp4', import.meta.url).href,
    h264: new URL('./ships/hms-surprise.h264.mp4', import.meta.url).href,
  },
  'hms-victory': {
    still: new URL('./ships/hms-victory.webp', import.meta.url).href,
    av1: new URL('./ships/hms-victory.av1.mp4', import.meta.url).href,
    h264: new URL('./ships/hms-victory.h264.mp4', import.meta.url).href,
  },
};
type Filmed = keyof typeof videos;
const isFilmed = (name: ShipName): name is Filmed => name in videos;

// The drawings are only addresses here, so the browser loads just one of them.
const ships: Record<Exclude<ShipName, Filmed>, Layout & { src: string }> = {
  endurance: { ...endurance, src: source(enduranceDrawing) },
};

/** The day's ship under sail. Decorative, so it is hidden from screen readers. */
export function Ship() {
  const name = shipOfTheDay(today());
  return isFilmed(name) ? (
    <FilmedShip {...videos[name]} />
  ) : (
    <DrawnShip name={name} />
  );
}

/** Fades into the colour of the page, which is part of the video. */
function FilmedShip({ still, av1, h264 }: (typeof videos)[Filmed]) {
  // With reduced motion no source applies, so only the still is loaded.
  const media = '(prefers-reduced-motion: no-preference)';
  return (
    <video
      aria-hidden
      autoPlay
      loop
      muted
      playsInline
      disablePictureInPicture
      disableRemotePlayback
      poster={still}
      width={896}
      height={780}
      className="h-auto w-md max-w-full"
    >
      {/* The first that the browser can play, and AV1 is smaller. */}
      <source
        src={av1}
        type='video/mp4; codecs="av01.0.04M.10"'
        media={media}
      />
      <source src={h264} type='video/mp4; codecs="avc1.64001f"' media={media} />
    </video>
  );
}

/**
 * Made by the scripts in illustrations/, where layers.py explains the layers.
 */
function DrawnShip({ name }: { name: Exclude<ShipName, Filmed> }) {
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
