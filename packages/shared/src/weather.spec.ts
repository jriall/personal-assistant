import type { Weather } from '@personal-assistant/api-client';
import { expect, it } from 'vitest';
import {
  describeWeather,
  LocationUnavailableError,
  pictureWeather,
  roundLocation,
  weatherProblem,
} from './weather';

const weather = (
  condition: string,
  change?: [hour: number, condition: string],
  temperature = 9,
) =>
  ({
    temperature,
    condition,
    isDay: true,
    change: change ? { hour: change[0], condition: change[1] } : null,
  }) as Weather;

it.each([
  [weather('cloudy', [16, 'rain']), '9° and dry, with rain from 4 pm'],
  [weather('clear'), '9° and dry'],
  [weather('clear', undefined, 0), '0° and dry'],
  [weather('fog', [11, 'snow'], -3), '−3° and foggy, with snow from 11 am'],
  [weather('rain', [12, 'cloudy']), '9° and raining, but dry from noon'],
  [weather('snow', [13, 'fog']), '9° and snowing, but dry from 1 pm'],
  [weather('thunderstorm'), '9° and stormy'],
  [
    weather('cloudy', [23, 'thunderstorm']),
    '9° and dry, with thunderstorms from 11 pm',
  ],
  // From a newer API.
  [weather('sandstorm'), '9°'],
  [weather('cloudy', [16, 'sandstorm']), '9° and dry'],
])('describes %j', (input, expected) => {
  expect(describeWeather(input)).toBe(expected);
});

it.each([
  [weather('cloudy'), 'cloudy'],
  [weather('clear', [16, 'rain']), 'rain'],
  [weather('rain', [16, 'clear']), 'rain'],
  [weather('clear'), 'clear'],
  [{ ...weather('clear'), isDay: false }, 'night'],
  [{ ...weather('cloudy'), isDay: false }, 'cloudy'],
])('pictures %j as %s', (input, expected) => {
  expect(pictureWeather(input)).toBe(expected);
});

it('rounds a location, and leaves out everything else about it', () => {
  // The centre of Paris.
  const exact = { latitude: 48.8567, longitude: 2.3508, speed: 1 };
  expect(roundLocation(exact)).toEqual({ latitude: 48.9, longitude: 2.4 });
});

it('says what went wrong', () => {
  expect(weatherProblem(new Error('Broken'))).toBe(
    'Could not load the weather.',
  );
  expect(weatherProblem(new LocationUnavailableError())).toMatch(/location/);
});
