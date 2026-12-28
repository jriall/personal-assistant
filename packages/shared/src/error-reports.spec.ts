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
            value: '… is not a function',
            mechanism: { type: 'onerror', handled: false },
            stacktrace: { frames: [{ filename: 'app.js', lineno: 1 }] },
          },
        ],
      },
    };
    expect(toPrivateReport(event)).toEqual(event);
  });

  it.each([
    ["Cannot read properties of undefined (reading 'x')", '… of undefined'],
    [`${SECRET} is not a function`, '… is not a function'],
    [`Cannot create property 'x' on string '${SECRET}'`, 'Message left out'],
    [`"${SECRET}" is not valid JSON`, 'Message left out'],
  ])('keeps only the fixed part of "%s"', (value, expected) => {
    expect(reportOf('TypeError', value)).toBe(expected);
  });

  it('leaves out what follows the path of an address', () => {
    const address = `https://app.test/tasks?search=${SECRET}\n#${SECRET}`;
    const report = toPrivateReport({
      exception: {
        values: [
          {
            stacktrace: { frames: [{ filename: address, abs_path: address }] },
          },
        ],
      },
    });
    expect(report.exception.values[0]?.stacktrace.frames).toEqual([
      {
        filename: 'https://app.test/tasks',
        abs_path: 'https://app.test/tasks',
      },
    ]);
  });
});
