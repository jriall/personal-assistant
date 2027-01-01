import { describe, expect, it } from 'vitest';
import {
  firstAuthor,
  isCoverShape,
  isSameAuthor,
  isSameTitle,
  shortTitle,
} from './book-match.js';

// Every book here is invented.

describe('shortTitle', () => {
  it.each([
    ['Salt Roads: A History', 'Salt Roads'],
    ['Salt Roads (Coast Trilogy, 2)', 'Salt Roads'],
    ['Salt Roads [Illustrated]', 'Salt Roads'],
    ['Salt Roads - A History', 'Salt Roads'],
    ['Salt Roads – A History', 'Salt Roads'],
    ['Half-Light', 'Half-Light'],
    ['  Salt Roads ', 'Salt Roads'],
    ['(untitled)', '(untitled)'],
  ])('shortens "%s" to "%s"', (title, short) => {
    expect(shortTitle(title)).toBe(short);
  });
});

describe('isSameTitle', () => {
  it.each([
    ['Salt Roads', 'Salt Roads: A History'],
    ['The Salt Roads', 'Salt Roads'],
    ['An Orchard', 'orchard'],
    ['SALT ROADS!', 'salt roads'],
    ['Café Łódź', 'Cafe Lodz'],
    ['Salt & Stone', 'Salt and Stone'],
    ['The Warden’s Map', "The Wardens' Map"],
    ['Half-Light', 'Half Light'],
    ['The', 'The'],
    ['海の道', '海の道'],
  ])('takes "%s" and "%s" for the same', (one, other) => {
    expect(isSameTitle(one, other)).toBe(true);
    expect(isSameTitle(other, one)).toBe(true);
  });

  it.each([
    ['Salt Roads', 'Summary of Salt Roads'],
    ['Salt Roads', 'Summary of Salt Roads: by Mara Ellwood'],
    ['Salt Roads', 'Salt Roads 2'],
    ['Salt Roads', 'Salt Road'],
    ['?', '!'],
  ])('tells "%s" and "%s" apart', (one, other) => {
    expect(isSameTitle(one, other)).toBe(false);
  });
});

describe('firstAuthor', () => {
  it.each([
    ['Mara Ellwood', 'Mara Ellwood'],
    ['Mara Ellwood, Tobias Renn', 'Mara Ellwood'],
    ['Mara Ellwood and Tobias Renn', 'Mara Ellwood'],
    ['Mara Ellwood & Tobias Renn', 'Mara Ellwood'],
    ['Mara Ellwood; Tobias Renn', 'Mara Ellwood'],
    ['Sandy Anders', 'Sandy Anders'],
  ])('of "%s" is "%s"', (authors, first) => {
    expect(firstAuthor(authors)).toBe(first);
  });
});

describe('isSameAuthor', () => {
  it.each([
    ['Mara Ellwood', ['Mara Ellwood']],
    ['M. Ellwood', ['Mara Ellwood']],
    ['Mara J. Ellwood', ['M. Ellwood']],
    ['Ellwood', ['Mara Ellwood']],
    ['Zoë Brontëson', ['Zoe Bronteson']],
    ['Mara Ellwood Jr.', ['Mara Ellwood']],
    ['Mara Ellwood and Tobias Renn', ['Ada Quill', 'Mara Ellwood']],
  ])('takes "%s" for one of %j', (author, people) => {
    expect(isSameAuthor(author, people)).toBe(true);
  });

  it.each([
    ['Mara Ellwood', ['Tobias Ellwood']],
    ['Mara Ellwood', ['Mara Renn']],
    ['Mara Ellwood', ['Ellwood']],
    ['Mara Ellwood and Tobias Renn', ['Tobias Renn']],
    ['Mara Ellwood', []],
    ['?', ['?']],
  ])('does not take "%s" for one of %j', (author, people) => {
    expect(isSameAuthor(author, people)).toBe(false);
  });
});

describe('isCoverShape', () => {
  it.each([
    [330, 500, true],
    [275, 500, true],
    [425, 500, true],
    [150, 230, true],
    [149, 230, false],
    [500, 500, false],
    [500, 330, false],
    [250, 500, false],
  ])('of %i by %i is %s', (width, height, isShape) => {
    expect(isCoverShape({ width, height })).toBe(isShape);
  });
});
