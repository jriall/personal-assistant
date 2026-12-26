import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatDate, fromDate, toDate, today } from './dates';

describe('converting dates', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it.each(['Pacific/Kiritimati', 'Europe/London', 'Pacific/Pago_Pago'])(
    'keeps the same day in %s',
    (timeZone) => {
      vi.stubEnv('TZ', timeZone);
      expect(toDate('2026-07-03').getDate()).toBe(3);
      expect(fromDate(toDate('2026-07-03'))).toBe('2026-07-03');
    },
  );

  it("uses the device's own date for today", () => {
    vi.useFakeTimers({ now: new Date('2026-07-03T23:30:00Z') });
    vi.stubEnv('TZ', 'Europe/London');
    expect(today()).toBe('2026-07-04');
  });
});

it('shows a date without moving it by a day', () => {
  expect(formatDate('2026-07-03')).toBe('3 Jul 2026');
});
