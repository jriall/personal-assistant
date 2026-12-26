import { afterEach, describe, expect, it, vi } from 'vitest';
import { fromDate, parseTypedDate, toDate } from './dates';

describe('parseTypedDate', () => {
  it.each([
    '3 Jul 2026',
    '3 july 2026',
    ' 03  Jul 2026 ',
    '3/7/2026',
    '03/07/2026',
    '2026-07-03',
  ])('reads "%s", with the day before the month', (text) => {
    expect(parseTypedDate(text)).toBe('2026-07-03');
  });

  it('reads an empty field as no date', () => {
    expect(parseTypedDate('  ')).toBeNull();
  });

  it.each(['3 Jul', '3 Jul 2', '3/7/202', '31/2/2026', '3/7/20260', 'soon'])(
    'does not accept "%s"',
    (text) => {
      expect(parseTypedDate(text)).toBeUndefined();
    },
  );
});

describe('converting dates', () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each(['Pacific/Kiritimati', 'Europe/London', 'Pacific/Pago_Pago'])(
    'keeps the same day in %s',
    (timeZone) => {
      vi.stubEnv('TZ', timeZone);
      expect(toDate('2026-07-03').getDate()).toBe(3);
      expect(fromDate(toDate('2026-07-03'))).toBe('2026-07-03');
    },
  );
});
