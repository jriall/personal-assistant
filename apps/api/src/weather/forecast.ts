import { z } from 'zod';
import { WeatherCondition, type Weather } from './weather.dto.js';

/** What the API asks Open-Meteo for, apart from the location. */
export const FORECAST = {
  current: 'temperature_2m,weather_code,is_day',
  hourly: 'weather_code',
  // The last hour of today ends at midnight, which is tomorrow's first entry.
  forecast_days: '2',
  // Gives times in the local time of the location.
  timezone: 'auto',
};

const localTime = z.string().regex(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/);

/** The parts of Open-Meteo's answer that are used. */
export const forecastSchema = z.object({
  current: z.object({
    time: localTime,
    temperature_2m: z.number(),
    weather_code: z.number(),
    is_day: z.number(), // 0 or 1
  }),
  hourly: z.object({
    time: z.array(localTime),
    weather_code: z.array(z.number().nullable()),
  }),
});
export type Forecast = z.infer<typeof forecastSchema>;

/**
 * Groups the weather codes of the World Meteorological Organization, as listed
 * at https://open-meteo.com/en/docs.
 */
function toCondition(code: number): WeatherCondition {
  if (code <= 1) return 'clear';
  if (code >= 95) return 'thunderstorm';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 51) return 'rain';
  return code >= 45 ? 'fog' : 'cloudy';
}

const WET: WeatherCondition[] = ['rain', 'snow', 'thunderstorm'];
const isWet = (condition: WeatherCondition) => WET.includes(condition);

/** Works out what matters today from a forecast. */
export function toWeather({ current, hourly }: Forecast): Weather {
  const condition = toCondition(current.weather_code);
  return {
    // Adding 0 turns -0 into 0.
    temperature: Math.round(current.temperature_2m) + 0,
    condition,
    isDay: current.is_day === 1,
    change: findChange(current.time, isWet(condition), hourly),
  };
}

function findChange(
  now: string,
  isWetNow: boolean,
  { time, weather_code }: Forecast['hourly'],
): Weather['change'] {
  const today = now.slice(0, 'yyyy-mm-dd'.length);
  for (const [index, code] of weather_code.entries()) {
    // The code for rain at 17:00 is about the hour before, so the rain starts
    // at the time of the previous entry.
    const start = time[index - 1];
    // Times in this form are in order when compared as text. The hour that has
    // already begun is left out, because when in it the weather changes is not
    // known.
    if (!start || start <= now || !start.startsWith(today)) continue;
    if (code === null) continue; // the forecast has a gap
    const condition = toCondition(code);
    if (isWet(condition) !== isWetNow) {
      return { hour: Number(start.slice(11, 13)), condition };
    }
  }
  return null;
}
