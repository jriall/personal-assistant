import { expect, it } from 'vitest';
import { findType, withEnding } from './attachment-types.js';

it.each([
  ['at the start', '%PDF-1.7'],
  ['after other bytes', `${' '.repeat(1019)}%PDF-1.7`],
])('recognises a PDF by its content, %s', (_, content) => {
  expect(findType(Buffer.from(content))?.mimeType).toBe('application/pdf');
});

it.each([
  ['too far in', `${' '.repeat(1020)}%PDF-1.7`],
  ['a web page', '<!doctype html><title>PDF</title>'],
  ['nothing', ''],
])('does not recognise %s', (_, content) => {
  expect(findType(Buffer.from(content))).toBeUndefined();
});

it.each([
  ['manual.pdf', 'manual.pdf'],
  ['MANUAL.PDF', 'MANUAL.PDF'],
  ['manual', 'manual.pdf'],
  ['manual.pdf.exe', 'manual.pdf.exe.pdf'],
])('names %s as %s', (name, expected) => {
  expect(withEnding(name, '.pdf')).toBe(expected);
});
