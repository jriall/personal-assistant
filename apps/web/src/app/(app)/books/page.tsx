import type { Metadata } from 'next';
import { Suspense } from 'react';
import { BookListPage } from '@/components/book-list-page';

export const metadata: Metadata = { title: 'Books' };

export default function Books() {
  return (
    // Required because the current tab comes from the address.
    <Suspense>
      <BookListPage />
    </Suspense>
  );
}
