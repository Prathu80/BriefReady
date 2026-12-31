import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '@fontsource-variable/source-sans-3';
import './globals.css';
import { Shell } from '@/components/Shell';
import { StoreProvider } from '@/components/store';

export const metadata: Metadata = { title: 'BriefReady', description: 'Nothing assumed. Nothing lost.' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <StoreProvider><Shell>{children}</Shell></StoreProvider>
      </body>
    </html>
  );
}
