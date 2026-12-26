import { Suspense } from 'react';
import { ProjectListPage } from '@/components/project-list-page';

export default function Projects() {
  return (
    // Required because the current tab comes from the address.
    <Suspense>
      <ProjectListPage />
    </Suspense>
  );
}
