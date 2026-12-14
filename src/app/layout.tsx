import type { Metadata, Viewport } from 'next';
import { cookies, headers } from 'next/headers';
import { Boogaloo, Capriola, Space_Mono } from 'next/font/google';
import type { ReactNode } from 'react';
import { Providers } from '@/components/Providers';
import {
  LANGUAGE_COOKIE_NAME,
  parseAcceptLanguageHeader,
  parseSavedLanguage,
  resolveSupportedLanguage,
} from '@/i18n/detect';
import type { Language } from '@/types/game';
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

async function detectInitialServerLanguage(): Promise<Language> {
  if (process.env.CAPACITOR_STATIC === 'true') {
    return 'en';
  }
  try {
    const cookieStore = await cookies();
    const saved = parseSavedLanguage(cookieStore.get(LANGUAGE_COOKIE_NAME)?.value);
    if (saved) {
      return saved;
    }
    const headerStore = await headers();
    const acceptLanguage = headerStore.get('accept-language');
    return resolveSupportedLanguage(parseAcceptLanguageHeader(acceptLanguage));
  } catch {
    return 'en';
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const lang = await detectInitialServerLanguage();
  const isEs = lang === 'es';
  const defaultTitle = isEs
    ? 'LinkIt — ¡Pasá el eslabón antes de que se apague!'
    : 'LinkIt — Pass the link before it dies!';
  const description = isEs
    ? 'Juego social global de papa caliente. ¡Pasá eslabones brillantes a amigos o jugadores de todo el mundo antes de que el reloj llegue a cero!'
    : 'Global hot potato game. Pass glowing Links to friends or random players around the world before the timer hits zero!';
  const ogDescription = isEs
    ? 'Juego social global de papa caliente. ¡Mantené vivos los eslabones entre ciudades y países antes de que se acabe el tiempo!'
    : 'Global hot potato game. Keep glowing Links alive across cities and countries before the clock runs out!';

  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: defaultTitle,
      template: '%s | LinkIt',
    },
    description,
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
      title: defaultTitle,
      description: ogDescription,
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
      title: defaultTitle,
      description: ogDescription,
      images: ['/og-image.jpg'],
    },
  };
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
  themeColor: '#FDF8F5',
  colorScheme: 'light',
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  const initialLanguage = await detectInitialServerLanguage();

  return (
    <html
      lang={initialLanguage}
      className={`${boogaloo.variable} ${capriola.variable} ${spaceMono.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen bg-warm-cream text-ink font-body antialiased selection:bg-butter-yellow selection:text-ink overflow-x-hidden">
        <Providers initialLanguage={initialLanguage}>{children}</Providers>
      </body>
    </html>
  );
}
