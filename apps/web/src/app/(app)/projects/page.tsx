import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ProjectListPage } from '@/components/project-list-page';

export const metadata: Metadata = { title: 'Projects' };

export default function Projects() {
  return (
    // Required because the current tab comes from the address.
    <Suspense>
      <ProjectListPage />
    </Suspense>
  );
}
