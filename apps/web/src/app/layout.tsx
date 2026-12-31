import { GeistSans } from 'geist/font/sans';
import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { connection } from 'next/server';
import type { ReactNode } from 'react';
import { Providers } from '@/components/providers';
import './globals.css';

// Only for the app's name. It comes from a package, so that building the app
// does not need Google Fonts.
const sansitaSwashed = localFont({
  src: '../../node_modules/@fontsource/sansita-swashed/files/sansita-swashed-latin-800-normal.woff2',
  weight: '800',
  variable: '--font-sansita-swashed',
});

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
    <html
      lang="en"
      className={`${GeistSans.variable} ${sansitaSwashed.variable}`}
    >
      <body className="min-h-dvh antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
