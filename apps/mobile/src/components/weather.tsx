import {
  ConnectionError,
  describeWeather,
  LocationRefusedError,
  pictureWeather,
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
import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { useWeather } from '@/hooks/use-weather';
import { colors } from '@/lib/theme';

const icons: Record<WeatherPicture, LucideIcon> = {
  clear: SunIcon,
  night: MoonIcon,
  cloudy: CloudIcon,
  fog: CloudFogIcon,
  rain: CloudRainIcon,
  snow: CloudSnowIcon,
  thunderstorm: CloudLightningIcon,
};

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
      <View className="flex-row items-center gap-2.5 pt-1">
        <Icon size={20} color={colors.mutedForeground} />
        <Text className="shrink text-muted-foreground">
          {describeWeather(weather)}
        </Text>
      </View>
    );
  }
  if (isFetching) {
    return (
      // As high as the line.
      <View
        accessible
        accessibilityLabel="Loading the weather"
        className="h-7 pt-1.5"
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
