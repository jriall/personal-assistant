import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { FORECAST, forecastSchema, toWeather } from './forecast.js';
import type { Weather, WeatherLocation } from './weather.dto.js';

const OPEN_METEO = 'https://api.open-meteo.com';
const TIMEOUT = 5000;

/** To about 10 km. The apps do this too, but the API does not rely on it. */
const roundDegrees = (degrees: number) =>
  (Math.round(degrees * 10) / 10 + 0).toFixed(1);

/**
 * Gets the weather from Open-Meteo. The location is only ever in the address of
 * that request, so no error of its own may leave here: it could repeat the
 * address.
 */
@Injectable()
export class WeatherService {
  private readonly logger = new Logger(WeatherService.name);
  private readonly endpoint: string;

  constructor(config: ConfigService<Env, true>) {
    this.endpoint =
      config.get('WEATHER_ENDPOINT', { infer: true }) || OPEN_METEO;
  }

  async find(location: WeatherLocation): Promise<Weather> {
    const url = new URL('/v1/forecast', this.endpoint);
    url.search = new URLSearchParams({
      latitude: roundDegrees(location.latitude),
      longitude: roundDegrees(location.longitude),
      ...FORECAST,
    }).toString();
    let answer: unknown;
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(TIMEOUT),
      });
      if (!response.ok) {
        await response.body?.cancel();
        throw this.unavailable(`answered with status ${response.status}`);
      }
      answer = await response.json();
    } catch (error) {
      if (error instanceof ServiceUnavailableException) throw error;
      const isTimeout = error instanceof Error && error.name === 'TimeoutError';
      throw this.unavailable(
        isTimeout ? 'took too long' : 'could not be reached or read',
      );
    }
    const forecast = forecastSchema.safeParse(answer);
    if (!forecast.success) {
      throw this.unavailable('answered in a form that is not known');
    }
    return toWeather(forecast.data);
  }

  /** Takes only our own words, which cannot hold the location. */
  private unavailable(problem: string) {
    this.logger.warn(`Open-Meteo ${problem}`);
    return new ServiceUnavailableException('The weather is not available');
  }
}
