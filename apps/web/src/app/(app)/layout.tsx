import type { ReactNode } from 'react';
import { Header } from '@/components/header';
import { PageMain } from '@/components/page-main';

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Header />
      <PageMain>{children}</PageMain>
    </>
  );
}
