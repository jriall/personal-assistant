import { shipOfTheDay, type ShipName } from '@personal-assistant/shared';
import { useIsFocused } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useState, useSyncExternalStore } from 'react';
import {
  AppState,
  Image,
  StyleSheet,
  View,
  type ImageSourcePropType,
  type ViewProps,
} from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useToday } from '@/hooks/use-today';
import { cn } from '@/lib/utils';
import cuttySarkVideo from '../../assets/ships/cutty-sark.mp4';
import cuttySark from '../../assets/ships/cutty-sark.webp';
import endeavourVideo from '../../assets/ships/endeavour.mp4';
import endeavour from '../../assets/ships/endeavour.webp';
import enduranceVideo from '../../assets/ships/endurance.mp4';
import endurance from '../../assets/ships/endurance.webp';
import goldenHindVideo from '../../assets/ships/golden-hind.mp4';
import goldenHind from '../../assets/ships/golden-hind.webp';
import hmsBeagleVideo from '../../assets/ships/hms-beagle.mp4';
import hmsBeagle from '../../assets/ships/hms-beagle.webp';
import hmsSurpriseVideo from '../../assets/ships/hms-surprise.mp4';
import hmsSurprise from '../../assets/ships/hms-surprise.webp';
import hmsVictoryVideo from '../../assets/ships/hms-victory.mp4';
import hmsVictory from '../../assets/ships/hms-victory.webp';

const ships: Record<ShipName, { still: ImageSourcePropType; video: number }> = {
  'cutty-sark': { still: cuttySark, video: cuttySarkVideo },
  endeavour: { still: endeavour, video: endeavourVideo },
  endurance: { still: endurance, video: enduranceVideo },
  'golden-hind': { still: goldenHind, video: goldenHindVideo },
  'hms-beagle': { still: hmsBeagle, video: hmsBeagleVideo },
  'hms-surprise': { still: hmsSurprise, video: hmsSurpriseVideo },
  'hms-victory': { still: hmsVictory, video: hmsVictoryVideo },
};

const isAppOpen = () => AppState.currentState === 'active';
function subscribe(onChange: () => void) {
  const subscription = AppState.addEventListener('change', onChange);
  return () => subscription.remove();
}

/** How long a video may take to start is unknown, so the still covers it. */
function ShipVideo({
  source,
  isInView,
  onStart,
}: {
  source: number;
  isInView: boolean;
  onStart: () => void;
}) {
  const isFocused = useIsFocused();
  const isOpen = useSyncExternalStore(subscribe, isAppOpen);
  const isPlaying = isFocused && isOpen && isInView;
  const player = useVideoPlayer(source, (player) => {
    player.loop = true;
    player.muted = true;
    player.audioMixingMode = 'mixWithOthers';
    // On by default, so the phone would never lock while she is shown.
    player.keepScreenOnWhilePlaying = false;
  });

  // Only while she can be seen, to save power.
  useEffect(() => {
    if (isPlaying) player.play();
    else player.pause();
  }, [player, isPlaying]);

  return (
    <VideoView
      testID="ship-video"
      player={player}
      nativeControls={false}
      // Her shape is the same to within a pixel, which would show as a line.
      contentFit="fill"
      // The default is a separate window, which does not scroll or fade with
      // the page.
      surfaceType="textureView"
      onFirstFrameRender={onStart}
      style={StyleSheet.absoluteFill}
    />
  );
}

/**
 * The day's ship under sail. Decorative, so screen readers skip it. Made from a
 * model by apps/web/scripts/record-ship.ts, and fades into the colour of the
 * page.
 */
export function Ship({
  className,
  isInView = true,
  onLayout,
}: {
  className?: string;
  /** False once she has been scrolled past. */
  isInView?: boolean;
  onLayout?: ViewProps['onLayout'];
}) {
  const isMotionReduced = useReducedMotion();
  const name = shipOfTheDay(useToday());
  const { still, video } = ships[name];
  // Which ship, because another takes over if the app is open at midnight.
  const [started, setStarted] = useState<ShipName>();
  return (
    <View
      testID="ship"
      onLayout={onLayout}
      className={cn('aspect-[896/780] h-auto w-full max-w-md', className)}
    >
      {!isMotionReduced && (
        <View
          importantForAccessibility="no-hide-descendants"
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
        >
          <ShipVideo
            key={name}
            source={video}
            isInView={isInView}
            onStart={() => setStarted(name)}
          />
        </View>
      )}
      {/* On top until the video has something to show, and if it never does. */}
      {(isMotionReduced || started !== name) && (
        <Image
          testID="ship-still"
          source={still}
          accessible={false}
          resizeMode="contain"
          className="size-full"
        />
      )}
    </View>
  );
}
