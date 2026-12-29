import { growImage } from './grow';
import { unzoomed } from './zoom';

const places = {
  from: { x: 16, y: 500, width: 96, height: 96 },
  box: { x: 0, y: 100, width: 400, height: 600 },
  image: { width: 800, height: 400 },
};

it('starts as the thumbnail, which cuts off the longer side', () => {
  const { frame, picture, scale } = growImage(0, places, unzoomed);
  expect(frame).toEqual(places.from);
  expect(picture.height * scale).toBeCloseTo(96);
  expect(picture.width * scale).toBeCloseTo(192);
});

it('ends as the whole image, in the middle of the box', () => {
  expect(growImage(1, places, unzoomed)).toEqual({
    frame: { x: 0, y: 300, width: 400, height: 200 },
    picture: { width: 400, height: 200 },
    scale: 1,
  });
});

it('shrinks from wherever the image was zoomed to', () => {
  const zoom = { x: 50, y: -20, scale: 2 };
  expect(growImage(1, places, zoom)).toMatchObject({
    frame: { x: -150, y: 180, width: 800, height: 400 },
    scale: 2,
  });
  expect(growImage(0, places, zoom).frame).toEqual(places.from);
});

it('never shows a gap around the picture on the way', () => {
  for (const image of [
    { width: 800, height: 400 },
    { width: 300, height: 900 },
  ]) {
    for (const progress of [0, 0.25, 0.5, 0.75, 1]) {
      const { frame, picture, scale } = growImage(
        progress,
        { ...places, image },
        unzoomed,
      );
      expect(picture.width * scale).toBeGreaterThanOrEqual(frame.width - 0.01);
      expect(picture.height * scale).toBeGreaterThanOrEqual(
        frame.height - 0.01,
      );
    }
  }
});
