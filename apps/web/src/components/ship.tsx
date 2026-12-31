import { shipOfTheDay, type ShipName } from '@personal-assistant/shared';
import { useToday } from '@/hooks/use-today';
import { cn } from '@/lib/utils';

type Video = { still: string; av1: string; h264: string };

// Recorded from the models in illustrations/models. These are only addresses,
// so the browser loads just one of the ships.
const videos: Record<ShipName, Video> = {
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
  endurance: {
    still: new URL('./ships/endurance.webp', import.meta.url).href,
    av1: new URL('./ships/endurance.av1.mp4', import.meta.url).href,
    h264: new URL('./ships/endurance.h264.mp4', import.meta.url).href,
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

/**
 * The day's ship under sail. Decorative, so it is hidden from screen readers. It
 * fades into the colour of the page, which is part of the video.
 */
export function Ship({ className }: { className?: string }) {
  const name = shipOfTheDay(useToday());
  const { still, av1, h264 } = videos[name];
  // With reduced motion no source applies, so only the still is loaded.
  const media = '(prefers-reduced-motion: no-preference)';
  return (
    <video
      // A video that has loaded ignores new sources, so each day has its own.
      key={name}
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
      className={cn('h-auto w-md max-w-full', className)}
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
