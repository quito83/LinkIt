import type { Metadata, Viewport } from 'next';
import { Boogaloo, Capriola, Space_Mono } from 'next/font/google';
import type { ReactNode } from 'react';
import { Providers } from '@/components/Providers';
import './globals.css';

const boogaloo = Boogaloo({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-boogaloo',
  display: 'swap',
});

const capriola = Capriola({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-capriola',
  display: 'swap',
});

const spaceMono = Space_Mono({
  weight: ['400', '700'],
  subsets: ['latin'],
  variable: '--font-space-mono',
  display: 'swap',
});

const siteUrl =
  process.env.NEXT_PUBLIC_APP_URL ||
  process.env.NEXT_PUBLIC_SITE_URL ||
  'https://linkit.app';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'LinkIt — Pass the link before it dies!',
    template: '%s | LinkIt',
  },
  description:
    'Global hot potato game. Pass glowing Links to friends or random players around the world before the timer hits zero!',
  applicationName: 'LinkIt',
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      { url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'LinkIt',
  },
  openGraph: {
    type: 'website',
    siteName: 'LinkIt',
    title: 'LinkIt — Pass the link before it dies!',
    description:
      'Global hot potato game. Keep glowing Links alive across cities and countries before the clock runs out!',
    url: '/',
    images: [
      {
        url: '/og-image.jpg',
        width: 1200,
        height: 630,
        alt: 'LinkIt — Global social hot potato game map',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'LinkIt — Pass the link before it dies!',
    description:
      'Global hot potato game. Keep glowing Links alive across cities and countries before time runs out!',
    images: ['/og-image.jpg'],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
  themeColor: '#FDF8F5',
  colorScheme: 'light',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${boogaloo.variable} ${capriola.variable} ${spaceMono.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen bg-warm-cream text-ink font-body antialiased selection:bg-butter-yellow selection:text-ink overflow-x-hidden">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
