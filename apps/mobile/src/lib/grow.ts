import type { HostInstance } from 'react-native';
import type { Size, Zoom } from '@/lib/zoom';

/** A place on the screen, from its top left. */
export type Rect = Size & { x: number; y: number };

/** Where something is on the screen now. */
export function placeOf(view: HostInstance | null): Rect | undefined {
  let place: Rect | undefined;
  // Answers before it returns.
  view?.measure((_x, _y, width, height, x, y) => {
    place = { x, y, width, height };
  });
  return place;
}

/**
 * An image on its way between its square thumbnail, at 0, and the whole of it
 * within a box, at 1. The frame shows as much of the picture as fits in it. The
 * picture keeps one size and is only scaled, so that it need not be drawn again.
 */
export function growImage(
  progress: number,
  { from, box, image }: { from: Rect; box: Rect; image: Size },
  /** Where the image has been moved to within the box. */
  zoom: Zoom,
): { frame: Rect; picture: Size; scale: number } {
  'worklet';
  const between = (start: number, end: number) =>
    start + (end - start) * progress;
  const fitted = Math.min(box.width / image.width, box.height / image.height);
  const picture = {
    width: image.width * fitted,
    height: image.height * fitted,
  };
  const end = {
    width: picture.width * zoom.scale,
    height: picture.height * zoom.scale,
  };
  // Thumbnails fill their squares, so the longer side is cut off.
  const covering = Math.max(
    from.width / picture.width,
    from.height / picture.height,
  );
  return {
    frame: {
      x: between(from.x, box.x + (box.width - end.width) / 2 + zoom.x),
      y: between(from.y, box.y + (box.height - end.height) / 2 + zoom.y),
      width: between(from.width, end.width),
      height: between(from.height, end.height),
    },
    picture,
    scale: between(covering, zoom.scale),
  };
}
