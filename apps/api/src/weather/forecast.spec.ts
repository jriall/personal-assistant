import { describe, expect, it } from 'vitest';
import { toWeather } from './forecast.js';

/**
 * A forecast made at `now`, in which the codes are those of the hours that
 * start at midnight, 1 am and so on. Open-Meteo gives each at the hour's end.
 */
const forecast = (now: string, code: number, hours: (number | null)[]) => ({
  current: {
    time: `2027-05-03T${now}`,
    temperature_2m: 9.4,
    weather_code: code,
    is_day: 1,
  },
  hourly: {
    time: Array.from(
      { length: hours.length + 1 },
      (_, index) =>
        `2027-05-0${index < 24 ? 3 : 4}T${String(index % 24).padStart(2, '0')}:00`,
    ),
    weather_code: [0, ...hours],
  },
});

/** A day of one kind of weather, apart from some hours. */
const day = (
  code: number,
  others: Record<number, number> = {},
): (number | null)[] =>
  Array.from({ length: 36 }, (_, hour) => others[hour] ?? code);

describe('toWeather', () => {
  it.each([
    [0, 'clear'],
    [1, 'clear'],
    [2, 'cloudy'],
    [3, 'cloudy'],
    [45, 'fog'],
    [48, 'fog'],
    [51, 'rain'],
    [67, 'rain'],
    [71, 'snow'],
    [77, 'snow'],
    [80, 'rain'],
    [82, 'rain'],
    [85, 'snow'],
    [86, 'snow'],
    [95, 'thunderstorm'],
    [99, 'thunderstorm'],
  ])('reads code %i as %s', (code, condition) => {
    expect(toWeather(forecast('10:15', code, day(code)))).toEqual({
      temperature: 9,
      condition,
      isDay: true,
      change: null,
    });
  });

  it('has no negative zero', () => {
    const cold = forecast('10:15', 0, day(0));
    cold.current.temperature_2m = -0.4;
    expect(toWeather(cold).temperature).toBe(0);
  });

  it('says when it is dark', () => {
    const night = forecast('22:15', 0, day(0));
    night.current.is_day = 0;
    expect(toWeather(night).isDay).toBe(false);
  });

  it.each([
    ['rain later', '10:15', 3, day(3, { 16: 61, 17: 61 }), 16, 'rain'],
    ['snow later', '10:15', 3, day(3, { 16: 73 }), 16, 'snow'],
    ['rain that stops', '10:15', 61, day(3, { 10: 61, 11: 61 }), 12, 'cloudy'],
    ['rain in the last hour', '10:15', 3, day(3, { 23: 61 }), 23, 'rain'],
    ['the next hour', '10:45', 3, day(3, { 11: 61 }), 11, 'rain'],
  ])('finds %s', (_case, now, code, hours, hour, condition) => {
    expect(toWeather(forecast(now, code, hours)).change).toEqual({
      hour,
      condition,
    });
  });

  it.each([
    ['earlier today', day(3, { 8: 61 })],
    ['this hour only, which it may already have done', day(3, { 10: 61 })],
    ['tomorrow', day(3, { 24: 61 })],
  ])('leaves out rain %s', (_case, hours) => {
    expect(toWeather(forecast('10:15', 3, hours)).change).toBeNull();
  });

  it('does not count a change from rain to snow', () => {
    const hours = day(61, { 12: 73 });
    expect(toWeather(forecast('10:15', 61, hours)).change).toBeNull();
  });

  it('ignores hours that are missing', () => {
    const hours = day(3, { 16: 61 });
    hours[12] = null;
    expect(toWeather(forecast('10:15', 3, hours)).change?.hour).toBe(16);
  });
});
