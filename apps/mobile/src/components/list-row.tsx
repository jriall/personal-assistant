import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import Animated from 'react-native-reanimated';
import { fadeIn, fadeOut, slide, slideAway } from '@/lib/motion';

const SetIsFinishing = createContext<(isFinishing: boolean) => void>(
  () => undefined,
);

/**
 * Makes the row that this is in slide away, and not fade, if it leaves its list
 * while the item is being finished.
 */
export function useSlidesAway(isFinishing: boolean) {
  const setIsFinishing = useContext(SetIsFinishing);
  useEffect(() => setIsFinishing(isFinishing), [isFinishing, setIsFinishing]);
}

/** Fades an item out when it leaves a list, and in when it joins one. */
export function ListRow({
  isNew,
  canSlide = false,
  children,
}: {
  /** From `useNewIds`. Rows also appear when scrolled to, which is not new. */
  isNew: boolean;
  /** Leave out in a `FlatList`, which moves its own rows. */
  canSlide?: boolean;
  children: ReactNode;
}) {
  const [isFinishing, setIsFinishing] = useState(false);
  return (
    <SetIsFinishing value={setIsFinishing}>
      <Animated.View
        testID="list-row"
        entering={isNew ? fadeIn : undefined}
        exiting={isFinishing ? slideAway : fadeOut}
        layout={canSlide ? slide : undefined}
      >
        {children}
      </Animated.View>
    </SetIsFinishing>
  );
}
