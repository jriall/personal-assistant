import { moveZoom, unzoomed } from './zoom';

const box = { width: 400, height: 800 };
/** Fits the box at 400 by 300. */
const image = { width: 2000, height: 1500 };
const centre = { x: 0, y: 0 };
const pinch = (scaleBy: number, at = centre) => ({ from: at, to: at, scaleBy });

it('keeps what is between the fingers in place', () => {
  // The point 100 to the right of the centre would move to 300.
  expect(moveZoom(unzoomed, pinch(3, { x: 100, y: 0 }), image, box)).toEqual({
    x: -200,
    y: 0,
    scale: 3,
  });
});

it('moves with the fingers, as far as the edges of the image', () => {
  const zoomed = { x: 0, y: 0, scale: 4 };
  const drag = (x: number, y: number) =>
    moveZoom(zoomed, { from: centre, to: { x, y }, scaleBy: 1 }, image, box);
  expect(drag(50, -20)).toEqual({ x: 50, y: -20, scale: 4 });
  // It is 1600 by 1200, so 600 and 200 are hidden on each side.
  expect(drag(5000, -5000)).toEqual({ x: 600, y: -200, scale: 4 });
});

it('stays in the centre in a direction that shows all of it', () => {
  const zoomed = { x: 0, y: 0, scale: 2 };
  expect(
    moveZoom(
      zoomed,
      { from: centre, to: { x: 10, y: 10 }, scaleBy: 1 },
      image,
      box,
    ),
  ).toEqual({ x: 10, y: 0, scale: 2 });
});

it('is never smaller than the box or too large', () => {
  const zoomed = { x: 200, y: 0, scale: 2 };
  expect(moveZoom(zoomed, pinch(0.1), image, box)).toEqual(unzoomed);
  expect(moveZoom(zoomed, pinch(100), image, box).scale).toBe(5);
});
