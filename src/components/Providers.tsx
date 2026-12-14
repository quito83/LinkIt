'use client';

import { useEffect, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { GameProvider } from '@/context/GameContext';
import { useI18n } from '@/i18n';
import { I18nProvider } from '@/i18n/I18nContext';
import type { Language } from '@/types/game';

function DocumentTitleSync() {
  const pathname = usePathname();
  const { language, t } = useI18n();

  useEffect(() => {
    if (typeof document === 'undefined') return;
    let nextTitle = t('pageTitles.home');
    if (pathname.startsWith('/leaderboard')) {
      nextTitle = t('pageTitles.leaderboard');
    } else if (pathname.startsWith('/friends')) {
      nextTitle = t('pageTitles.friends');
    } else if (pathname.startsWith('/profile')) {
      nextTitle = t('pageTitles.profile');
    } else if (pathname.startsWith('/chain/')) {
      const code = pathname.split('/')[2] ?? '';
      nextTitle = code ? `${t('chain.title', { code })} | LinkIt` : t('pageTitles.chain');
    } else if (pathname.startsWith('/claim/')) {
      const code = pathname.split('/')[2] ?? '';
      nextTitle = code ? `${t('claim.title', { code })} | LinkIt` : t('pageTitles.claim');
    }
    const syncTitle = () => {
      if (document.title !== nextTitle) {
        document.title = nextTitle;
      }
    };

    syncTitle();
    const rafId = window.requestAnimationFrame(syncTitle);
    const titleEl = document.querySelector('title');
    let observer: MutationObserver | null = null;
    if (titleEl) {
      observer = new MutationObserver(syncTitle);
      observer.observe(titleEl, { childList: true, characterData: true, subtree: true });
    } else if (document.head) {
      observer = new MutationObserver(syncTitle);
      observer.observe(document.head, { childList: true });
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
    };
  }, [language, pathname, t]);

  return null;
}

export function Providers({
  children,
  initialLanguage = 'en',
}: {
  children: ReactNode;
  initialLanguage?: Language;
}) {
  return (
    <I18nProvider initialLanguage={initialLanguage}>
      <DocumentTitleSync />
      <GameProvider>{children}</GameProvider>
    </I18nProvider>
  );
}

export default Providers;
