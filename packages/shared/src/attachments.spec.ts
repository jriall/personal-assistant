import { expect, it } from 'vitest';
import {
  checkAttachmentFile,
  formatSize,
  splitName,
  toAttachmentName,
} from './attachments';

const file = {
  name: 'manual.pdf',
  type: 'application/pdf',
  size: 20 * 1024 * 1024,
};

it.each([file, { ...file, name: 'manual' }, { ...file, type: '' }])(
  'accepts %o',
  (accepted) => {
    expect(() => checkAttachmentFile(accepted)).not.toThrow();
  },
);

it.each([
  [{ ...file, size: file.size + 1 }, /20 MB/],
  [{ ...file, name: 'page.html', type: 'text/html' }, /Only PDFs/],
  [{ ...file, name: 'manual', type: '' }, /Only PDFs/],
])('refuses %o', (refused, message) => {
  expect(() => checkAttachmentFile(refused)).toThrow(message);
});

it.each([
  ['Zoë 😀.pdf', 'Zoë 😀.pdf'],
  ['a/b\\c\n.pdf', 'a_b_c_.pdf'],
  [' ', 'Attachment'],
  [`${'a'.repeat(300)}.pdf`, `${'a'.repeat(251)}.pdf`],
  // Half an emoji would not fit, so all of it goes.
  [`${'😀'.repeat(200)}.pdf`, `${'😀'.repeat(125)}.pdf`],
])('sends the name %j as %j', (name, expected) => {
  expect(toAttachmentName(name)).toBe(expected);
});

it.each([
  ['Boiler manual 2026.pdf', 'Boiler manua', 'l 2026.pdf'],
  ['a.pdf', '', 'a.pdf'],
])('splits %s before its end', (name, start, end) => {
  expect(splitName(name)).toEqual({ start, end });
});

it.each([
  [0, '1 KB'],
  [1500, '1 KB'],
  [1023 * 1024, '1023 KB'],
  [1024 * 1024 - 1, '1 MB'],
  [2_500_000, '2.4 MB'],
  [20 * 1024 * 1024, '20 MB'],
])('writes %i bytes as %s', (bytes, expected) => {
  expect(formatSize(bytes)).toBe(expected);
});
