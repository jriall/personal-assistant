import { Suspense } from 'react';
import { AreaListPage } from '@/components/area-list-page';

export default function Areas() {
  return (
    // Required because the current tab comes from the address.
    <Suspense>
      <AreaListPage />
    </Suspense>
  );
}
