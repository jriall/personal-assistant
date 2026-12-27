import { expect, it } from 'vitest';
import { shipOfTheDay } from './ships';

it.each([
  ['2026-07-06', 'hms-surprise'], // a Monday
  ['2026-07-07', 'hms-victory'],
  ['2026-07-08', 'endeavour'],
  ['2026-07-09', 'cutty-sark'],
  ['2026-07-10', 'endurance'],
  ['2026-07-11', 'golden-hind'],
  ['2026-07-12', 'hms-beagle'],
  ['2026-07-13', 'hms-surprise'],
])('shows on %s the ship %s', (date, ship) => {
  expect(shipOfTheDay(date)).toBe(ship);
});
