export type Size = { width: number; height: number };
type Point = { x: number; y: number };
/** How far an image has moved from the centre of its box, and its scale. */
export type Zoom = Point & { scale: number };

/** Enough to see every pixel of the largest image on a phone. */
const maxScale = 5;

export const unzoomed: Zoom = { x: 0, y: 0, scale: 1 };

/**
 * Moves what was under the fingers at `from` to where they are now, `to`.
 * Both are measured from the centre of the box, which the image first fits.
 */
export function moveZoom(
  zoom: Zoom,
  { from, to, scaleBy }: { from: Point; to: Point; scaleBy: number },
  image: Size,
  box: Size,
): Zoom {
  'worklet';
  const scale = Math.min(Math.max(zoom.scale * scaleBy, 1), maxScale);
  const fitted = Math.min(box.width / image.width, box.height / image.height);
  // An edge of the image never comes further in than the edge of the box, and
  // it stays in the centre while it is smaller than the box.
  const limit = (position: number, imageLength: number, boxLength: number) => {
    const most = Math.max((imageLength * fitted * scale - boxLength) / 2, 0);
    return Math.min(Math.max(position, -most), most);
  };
  const change = scale / zoom.scale;
  return {
    x: limit(to.x - (from.x - zoom.x) * change, image.width, box.width),
    y: limit(to.y - (from.y - zoom.y) * change, image.height, box.height),
    scale,
  };
}
