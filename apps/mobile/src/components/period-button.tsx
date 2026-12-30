import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react-native';
import { HeaderButton } from '@/components/header-buttons';

/** Shows the week or month before or after the one on the screen. */
export const PeriodButton = ({
  to,
  period,
  disabled,
  onPress,
}: {
  to: 'previous' | 'next';
  period: 'week' | 'month';
  disabled: boolean;
  onPress: () => void;
}) => (
  <HeaderButton
    label={`${to === 'next' ? 'Next' : 'Previous'} ${period}`}
    icon={to === 'next' ? ChevronRightIcon : ChevronLeftIcon}
    disabled={disabled}
    onPress={onPress}
  />
);
