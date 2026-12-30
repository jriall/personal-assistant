import {
  describeWeather,
  LocationRefusedError,
  pictureWeather,
  weatherProblem,
  type WeatherPicture,
} from '@personal-assistant/shared';
import {
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Moon,
  Sun,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useWeather } from '@/hooks/use-weather';

const icons: Record<WeatherPicture, LucideIcon> = {
  clear: Sun,
  night: Moon,
  cloudy: Cloud,
  fog: CloudFog,
  rain: CloudRain,
  snow: CloudSnow,
  thunderstorm: CloudLightning,
};

/**
 * The weather where the device is, in a line. Loads by itself, so that nothing
 * else waits for it, and is left out if the user does not share the location.
 */
export function Weather() {
  const { permission, weather, error, isFetching, load } = useWeather();
  // The user said no, here or in the browser's settings, so do not ask again.
  if (permission === 'denied') return null;
  if (weather) {
    const Icon = icons[pictureWeather(weather)];
    return (
      <p className="flex min-h-8 items-center gap-2.5 text-muted-foreground">
        <Icon aria-hidden className="size-5 shrink-0" />
        {describeWeather(weather)}
      </p>
    );
  }
  if (isFetching) {
    return (
      // As high as the line.
      <div
        role="status"
        aria-label="Loading the weather"
        className="h-8 py-1.5"
      >
        <Skeleton className="h-5 w-56" />
      </div>
    );
  }
  // Not every browser remembers a no.
  if (error instanceof LocationRefusedError) return null;
  if (error) {
    return (
      <div className="flex flex-wrap items-center gap-x-2 text-muted-foreground">
        <p>{weatherProblem(error)}</p>
        <Button variant="ghost" onClick={load}>
          Try again
        </Button>
      </div>
    );
  }
  // Otherwise the browser would ask for the location without saying why.
  return permission === 'prompt' ? (
    <Button variant="secondary" className="self-start" onClick={load}>
      <CloudSun aria-hidden />
      Show weather
    </Button>
  ) : null;
}
