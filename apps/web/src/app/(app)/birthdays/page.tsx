import type { Metadata } from 'next';
import { Suspense } from 'react';
import { BirthdayListPage } from '@/components/birthday-list-page';

export const metadata: Metadata = { title: 'Birthdays' };

export default function Birthdays() {
  return (
    // Required because the current tab comes from the address.
    <Suspense>
      <BirthdayListPage />
    </Suspense>
  );
}
