import {
  describeWeather,
  LocationRefusedError,
  pictureWeather,
  WEATHER_CREDIT,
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
      <div className="flex min-h-8 flex-wrap items-center gap-x-4 text-muted-foreground">
        <p className="flex items-center gap-2.5">
          <Icon aria-hidden className="size-5 shrink-0" />
          {describeWeather(weather)}
        </p>
        <a
          href={WEATHER_CREDIT.url}
          className="text-xs underline-offset-4 hover:text-foreground hover:underline pointer-coarse:py-3.5"
        >
          {WEATHER_CREDIT.text}
        </a>
      </div>
    );
  }
  if (isFetching) {
    return (
      // As high as the line, including the credit where that goes below it.
      <div
        role="status"
        aria-label="Loading the weather"
        className="h-8 py-1.5 max-sm:h-10 max-sm:pointer-coarse:h-17"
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
