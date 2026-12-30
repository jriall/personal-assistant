import {
  ConnectionError,
  describeWeather,
  LocationRefusedError,
  pictureWeather,
  WEATHER_CREDIT,
  weatherProblem,
  type WeatherPicture,
} from '@personal-assistant/shared';
import {
  CloudFogIcon,
  CloudIcon,
  CloudLightningIcon,
  CloudRainIcon,
  CloudSnowIcon,
  CloudSunIcon,
  MoonIcon,
  SunIcon,
  type LucideIcon,
} from 'lucide-react-native';
import { Linking, Pressable, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { useWeather } from '@/hooks/use-weather';
import { colors } from '@/lib/theme';
import { showToast } from '@/lib/toast';

const icons: Record<WeatherPicture, LucideIcon> = {
  clear: SunIcon,
  night: MoonIcon,
  cloudy: CloudIcon,
  fog: CloudFogIcon,
  rain: CloudRainIcon,
  snow: CloudSnowIcon,
  thunderstorm: CloudLightningIcon,
};

const openCredit = () =>
  Linking.openURL(WEATHER_CREDIT.url).catch(() =>
    showToast({
      title: 'Could not open Open-Meteo.com',
      reason: 'No app on this phone could open the link.',
    }),
  );

/**
 * The weather where the phone is, in a line. Loads by itself, so that nothing
 * else waits for it, and is left out if the user does not share the location or
 * there is no connection.
 */
export function Weather() {
  const { access, isOffline, weather, error, isFetching, ask, retry } =
    useWeather();
  // The user said no, here or in Android's settings, so do not ask again.
  if (access === undefined || access === 'refused') return null;
  if (weather) {
    const Icon = icons[pictureWeather(weather)];
    return (
      <View className="flex-row flex-wrap items-center gap-x-4 pt-1">
        <View className="flex-row items-center gap-2.5">
          <Icon size={20} color={colors.mutedForeground} />
          <Text className="text-muted-foreground">
            {describeWeather(weather)}
          </Text>
        </View>
        {/* 48 high to tap, with the space around it. */}
        <Pressable role="link" hitSlop={8} onPress={() => void openCredit()}>
          <Text className="py-2 text-xs text-muted-foreground">
            {WEATHER_CREDIT.text}
          </Text>
        </Pressable>
      </View>
    );
  }
  if (isFetching) {
    return (
      // As high as the line with the credit below it.
      <View
        accessible
        accessibilityLabel="Loading the weather"
        className="h-15 pt-1.5"
      >
        <Skeleton className="h-5 w-56" />
      </View>
    );
  }
  // The rest of the page says when there is no connection.
  if (
    isOffline ||
    error instanceof ConnectionError ||
    error instanceof LocationRefusedError
  )
    return null;
  if (error) {
    return (
      <View className="flex-row flex-wrap items-center gap-x-2 pt-1">
        <Text className="text-muted-foreground">{weatherProblem(error)}</Text>
        <Button variant="ghost" onPress={retry}>
          <Text>Try again</Text>
        </Button>
      </View>
    );
  }
  // Otherwise Android would ask for the location without saying why.
  return access === 'askable' ? (
    <Button
      variant="secondary"
      className="mt-2 self-start"
      onPress={() => void ask()}
    >
      <CloudSunIcon size={16} color={colors.foreground} />
      <Text>Show weather</Text>
    </Button>
  ) : null;
}
