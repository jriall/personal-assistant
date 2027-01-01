import { Image as Picture } from 'expo-image';
import { BookOpenIcon } from 'lucide-react-native';
import { View } from 'react-native';
import { coverPreviewSource } from '@/lib/api';
import { colors } from '@/lib/theme';

/** A cover to choose from, which the API passes on without saving it. */
export const OpenLibraryPicture = ({
  coverId,
  width,
}: {
  /** Open Library's number for it. An icon is shown if there is none. */
  coverId: number | null;
  width: number;
}) => (
  <View
    aria-hidden
    style={{ width, height: width * 1.5 }}
    className="shrink-0 items-center justify-center overflow-hidden rounded-[4px] bg-muted"
  >
    {coverId === null ? (
      <BookOpenIcon size={18} color={colors.mutedForeground} />
    ) : (
      <Picture
        source={coverPreviewSource(coverId)}
        // Most are never chosen, so they are not saved on the phone.
        cachePolicy="memory"
        contentFit="cover"
        transition={150}
        style={{ position: 'absolute', inset: 0 }}
      />
    )}
  </View>
);
