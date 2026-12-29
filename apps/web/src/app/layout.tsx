import { GeistSans } from 'geist/font/sans';
import type { Metadata, Viewport } from 'next';
import { connection } from 'next/server';
import type { ReactNode } from 'react';
import { Providers } from '@/components/providers';
import './globals.css';

export const metadata: Metadata = {
  // No title here, because it would override those of the details pages.
  robots: { index: false, follow: false },
};

// The keyboard of a phone makes the page shorter instead of covering it, so
// that a dialog stays in view.
export const viewport: Viewport = { interactiveWidget: 'resizes-content' };

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  // Pages built in advance could not include the nonce of each request, without
  // which the browser refuses to run their scripts. See proxy.ts.
  await connection();
  return (
    <html lang="en" className={GeistSans.variable}>
      <body className="min-h-dvh antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
