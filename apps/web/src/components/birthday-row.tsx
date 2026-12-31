import type { BirthdayRow as Birthday } from '@personal-assistant/shared';
import { CakeIcon } from 'lucide-react';
import { HomeRow } from '@/components/home-row';

/** Not a link, because the page of a birthday is only for changing it. */
export const BirthdayRow = ({ birthday }: { birthday: Birthday }) => (
  <HomeRow
    icon={<CakeIcon aria-hidden className="size-5 text-muted-foreground" />}
  >
    {birthday.text}
  </HomeRow>
);
