'use client';

import type { ReactNode } from 'react';
import { GameProvider } from '@/context/GameContext';
import { I18nProvider } from '@/i18n/I18nContext';

export function Providers({ children }: { children: ReactNode }) {
  return (
    <I18nProvider>
      <GameProvider>{children}</GameProvider>
    </I18nProvider>
  );
}

export default Providers;
