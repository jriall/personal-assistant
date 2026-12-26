import type { ReactNode } from 'react';
import { Header } from '@/components/header';

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Header />
      <main className="mx-auto max-w-7xl px-6 py-8">{children}</main>
    </>
  );
}
