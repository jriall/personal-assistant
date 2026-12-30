import { toFileName } from './attachment-files';

jest.mock('./api', () => ({}));
jest.mock('expo-document-picker', () => ({}));
jest.mock('expo-file-system', () => ({}));

it.each([
  ['Boiler manual.pdf', 'Boiler manual.pdf'],
  ['50% off? #1.pdf', '50% off? #1.pdf'],
  ['..', '_'],
  ['../../secret.pdf', '__.._secret.pdf'],
  ['.hidden.pdf', '_hidden.pdf'],
  [`${'a'.repeat(100)}.pdf`, `${'a'.repeat(56)}.pdf`],
])('saves %s as %s', (name, expected) => {
  expect(toFileName(name)).toBe(expected);
});

it('fits a name of characters that take four bytes', () => {
  const name = toFileName(`${'😀'.repeat(100)}.pdf`);
  expect(new TextEncoder().encode(name).length).toBeLessThanOrEqual(255);
  expect(name).toMatch(/^(😀)+\.pdf$/u);
});
