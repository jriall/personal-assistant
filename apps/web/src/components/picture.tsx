import { ImageOffIcon } from 'lucide-react';
import { useState, type ComponentProps } from 'react';

/** Shows an icon instead when the image cannot be loaded. */
export function Picture({
  src,
  onFail,
  fadesIn = false,
  style,
  ...props
}: ComponentProps<'img'> & {
  src?: string;
  onFail: () => void;
  /**
   * Hides it until all of it has loaded, so only for a small one or one that
   * nobody is waiting for.
   */
  fadesIn?: boolean;
}) {
  const [failedSrc, setFailedSrc] = useState<string>();
  const [hasLoaded, setHasLoaded] = useState(false);
  if (!src) return null;
  if (failedSrc === src) {
    return (
      <span
        role="img"
        aria-label="Could not load the image"
        className="grid size-full min-h-24 min-w-24 place-items-center text-muted-foreground"
      >
        <ImageOffIcon />
      </span>
    );
  }
  return (
    <img
      {...props}
      src={src}
      style={{
        ...style,
        ...(fadesIn && {
          opacity: hasLoaded ? 1 : 0,
          transition: 'opacity 150ms',
        }),
      }}
      onLoad={() => setHasLoaded(true)}
      onError={() => {
        setFailedSrc(src);
        onFail();
      }}
    />
  );
}
