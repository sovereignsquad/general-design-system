import type { ReactNode } from 'react';
import { getGdsAppearanceScript } from '@sovereignsquad/gds-theme/server';
import '@sovereignsquad/gds-theme/styles.css';
import './globals.css';
import Providers from './providers';

export const metadata = {
  title: 'GDS Next.js Reference',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: getGdsAppearanceScript({ defaults: { colorScheme: 'light' } }) }} />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
