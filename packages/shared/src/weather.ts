import type {
  Weather,
  WeatherCondition,
  WeatherLocation,
} from '@personal-assistant/api-client';
import { UserError } from './errors';

/** How long the weather is shown before it is loaded again. */
export const WEATHER_LIFETIME = 30 * 60 * 1000;

/** Must be beside the weather wherever it is shown, for Open-Meteo's licence. */
export const WEATHER_CREDIT = {
  text: 'Weather data by Open-Meteo.com',
  url: 'https://open-meteo.com/',
};

/** The user, or the device's settings, did not allow the location to be used. */
export class LocationRefusedError extends UserError {
  constructor() {
    super('This app may not use your location.');
  }
}

/** The device could not work out where it is. */
export class LocationUnavailableError extends UserError {
  constructor() {
    super('Could not find your location for the weather.');
  }
}

const roundDegrees = (degrees: number) => Math.round(degrees * 10) / 10;

/**
 * Makes a location only accurate to about 10 km. Do this before it is sent
 * anywhere. Copies only what is needed, because devices give more, such as the
 * speed.
 */
export const roundLocation = ({
  latitude,
  longitude,
}: WeatherLocation): WeatherLocation => ({
  latitude: roundDegrees(latitude),
  longitude: roundDegrees(longitude),
});

type Words = {
  /** What it is like now. */
  now: string;
  /** What is coming. Only for what falls from the sky. */
  later?: string;
};

const words: Record<WeatherCondition, Words> = {
  clear: { now: 'dry' },
  cloudy: { now: 'dry' },
  fog: { now: 'foggy' },
  rain: { now: 'raining', later: 'rain' },
  snow: { now: 'snowing', later: 'snow' },
  thunderstorm: { now: 'stormy', later: 'thunderstorms' },
};

/** The Android app can be older than the API, and not know a condition. */
const wordsFor = (condition: WeatherCondition): Words | undefined =>
  condition in words ? words[condition] : undefined;

const formatHour = (hour: number) =>
  hour === 12 ? 'noon' : hour < 12 ? `${hour} am` : `${hour - 12} pm`;

/** "9° and dry, with rain from 4 pm", or "2° and snowing, but dry from noon" */
export function describeWeather({
  temperature,
  condition,
  change,
}: Pick<Weather, 'temperature' | 'condition' | 'change'>) {
  const now = wordsFor(condition)?.now;
  const degrees = `${temperature < 0 ? '−' : ''}${Math.abs(temperature)}°`;
  const start = now ? `${degrees} and ${now}` : degrees;
  const next = change && wordsFor(change.condition);
  if (!next) return start;
  const from = `from ${formatHour(change.hour)}`;
  return next.later
    ? `${start}, with ${next.later} ${from}`
    : `${start}, but dry ${from}`;
}

export type WeatherPicture = WeatherCondition | 'night';

/** What to draw beside the words: rain that is coming, or what it is like now. */
export function pictureWeather({
  condition,
  isDay,
  change,
}: Pick<Weather, 'condition' | 'isDay' | 'change'>): WeatherPicture {
  if (change && wordsFor(change.condition)?.later) return change.condition;
  return condition === 'clear' && !isDay ? 'night' : condition;
}

/** Why there is no weather, when it should be there. */
export const weatherProblem = (error: unknown) =>
  error instanceof LocationUnavailableError
    ? error.message
    : 'Could not load the weather.';
