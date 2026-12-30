import type { Metadata } from 'next';
import { Suspense } from 'react';
import { HabitListPage } from '@/components/habit-list-page';

export const metadata: Metadata = { title: 'Habits' };

export default function Habits() {
  return (
    // Required because the current tab comes from the address.
    <Suspense>
      <HabitListPage />
    </Suspense>
  );
}
