import type { Metadata } from 'next';
import { Suspense } from 'react';
import { NoteListPage } from '@/components/note-list-page';

export const metadata: Metadata = { title: 'Notes' };

export default function Notes() {
  return (
    // Required because the current tab comes from the address.
    <Suspense>
      <NoteListPage />
    </Suspense>
  );
}
