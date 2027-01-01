import type { ShipName } from '@personal-assistant/shared';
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
import { cn } from '@/lib/utils';
import cuttySark from '../../assets/ships/cutty-sark.webp';
import endeavour from '../../assets/ships/endeavour.webp';
import enduranceVideo from '../../assets/ships/endurance.mp4';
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

// Trial: only Endurance has a video, so she is shown every day. Go back to
// shipOfTheDay before merging.
const trialShip: ShipName = 'endurance';
const trialVideo = enduranceVideo;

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
  const [hasStarted, setHasStarted] = useState(false);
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
            source={trialVideo}
            isInView={isInView}
            onStart={() => setHasStarted(true)}
          />
        </View>
      )}
      {/* On top until the video has something to show, and if it never does. */}
      {(isMotionReduced || !hasStarted) && (
        <Image
          testID="ship-still"
          source={ships[trialShip]}
          accessible={false}
          resizeMode="contain"
          className="size-full"
        />
      )}
    </View>
  );
}
