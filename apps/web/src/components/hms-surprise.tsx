import layers from '@/components/hms-surprise.json';
import styles from '@/components/hms-surprise.module.css';
import drawing from '@/components/hms-surprise.svg';
import { cn } from '@/lib/utils';

const source = (drawing as { src: string }).src;

/**
 * HMS Surprise under sail. Decorative, so it is hidden from screen readers.
 * Made by scripts/draw-hms-surprise.py, which explains the layers.
 */
export const HmsSurprise = () => (
  <div
    aria-hidden
    className="relative aspect-[864/752] w-md max-w-full overflow-hidden"
  >
    {layers.map(({ id, motion, style, shade }) => (
      <div key={id} className={cn(styles.layer, styles[motion])} style={style}>
        <img src={`${source}#${id}`} alt="" />
        {shade && (
          <img src={`${source}#${shade}`} alt="" className={styles.shade} />
        )}
      </div>
    ))}
  </div>
);
