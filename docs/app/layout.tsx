import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { RootProvider } from 'fumadocs-ui/provider/next';
import './global.css';
import { site, indexable } from '@/lib/site';

export const metadata: Metadata = {
  title: { default: 'Ramis.js', template: '%s | Ramis.js' },
  metadataBase: site.url,
  icons: { icon: [{ url: '/icon.svg', type: 'image/svg+xml', sizes: 'any' }] },
  description: site.description,
  alternates: { canonical: '/' },
  applicationName: site.name,
  robots: { index: indexable, follow: indexable },
  openGraph: {
    url: '/',
    type: 'website',
    siteName: site.name,
    title: site.name,
    description: site.description,
    images: ['/opengraph-image'],
  },
  twitter: {
    card: 'summary_large_image',
    title: site.name,
    description: site.description,
    images: ['/opengraph-image'],
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark" style={{ colorScheme: 'dark' }} suppressHydrationWarning>
      <body className="flex min-h-screen flex-col antialiased">
        <RootProvider theme={{ enabled: false }}>{children}</RootProvider>
      </body>
    </html>
  );
}
