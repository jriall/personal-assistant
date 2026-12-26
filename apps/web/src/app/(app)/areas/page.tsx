import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AreaListPage } from '@/components/area-list-page';

export const metadata: Metadata = { title: 'Areas' };

export default function Areas() {
  return (
    // Required because the current tab comes from the address.
    <Suspense>
      <AreaListPage />
    </Suspense>
  );
}
