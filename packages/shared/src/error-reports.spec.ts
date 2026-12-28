import { describe, expect, it } from 'vitest';
import { toPrivateReport } from './error-reports';

const SECRET = 'Buy a surprise present';

const reportOf = (type: string, value: string) =>
  toPrivateReport({ exception: { values: [{ type, value }] } }).exception
    .values[0]?.value;

describe('toPrivateReport', () => {
  it('leaves out everything that could be personal', () => {
    const report = toPrivateReport({
      event_id: '1',
      message: SECRET,
      server_name: SECRET,
      transaction: SECRET,
      user: { email: SECRET },
      request: { url: SECRET, headers: { Cookie: SECRET } },
      breadcrumbs: [{ message: SECRET }],
      extra: { task: SECRET },
      tags: { title: SECRET },
      somethingNew: SECRET,
      contexts: {
        device: { model: 'Pixel', name: SECRET },
        state: { task: SECRET },
      },
      exception: {
        values: [
          {
            type: 'Error',
            value: SECRET,
            mechanism: { type: 'generic', handled: false, data: { a: SECRET } },
            stacktrace: {
              frames: [{ filename: 'app.js', lineno: 1, vars: { a: SECRET } }],
            },
          },
        ],
      },
    });
    expect(JSON.stringify(report)).not.toContain(SECRET);
  });

  it('keeps what is needed to find the mistake', () => {
    const event = {
      event_id: '1',
      release: 'app@1',
      debug_meta: { images: [{ debug_id: 'a' }] },
      contexts: { device: { model: 'Pixel' }, os: { name: 'Android' } },
      exception: {
        values: [
          {
            type: 'TypeError',
            value: 'undefined is not a function',
            mechanism: { type: 'onerror', handled: false },
            stacktrace: { frames: [{ filename: 'app.js', lineno: 1 }] },
          },
        ],
      },
    };
    expect(toPrivateReport(event)).toEqual(event);
  });

  it('keeps a message only if JavaScript wrote it about the code', () => {
    expect(reportOf('RangeError', 'Invalid time value')).toBe(
      'Invalid time value',
    );
    expect(reportOf('SyntaxError', `"${SECRET}" is not valid JSON`)).toBe(
      'Message left out',
    );
  });
});
