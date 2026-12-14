'use client';

import type { ReactNode } from 'react';
import { LinkTrayModal } from '@/components/gameplay/LinkTrayModal';
import { BottomNavDock } from '@/components/layout/BottomNavDock';
import { TopHeaderPill } from '@/components/layout/TopHeaderPill';
import { AuthModal } from '@/components/ui/AuthModal';
import { OnboardingTutorialModal } from '@/components/ui/OnboardingTutorialModal';
import { ToastLayer } from '@/components/ui/ToastLayer';

export interface AppShellProps {
  children: ReactNode;
  fullBleed?: boolean;
}

export function AppShell({ children, fullBleed = false }: AppShellProps) {
  if (fullBleed) {
    return (
      <div className="relative w-full h-[100dvh] min-h-[560px] overflow-hidden bg-ocean-blue">
        {/* Floating Top HUD */}
        <div className="fixed top-0 inset-x-0 z-30 pointer-events-none pt-safe">
          <div className="w-full max-w-md mx-auto px-4 pt-3 pointer-events-auto">
            <TopHeaderPill />
          </div>
        </div>

        {/* Full-bleed Map Canvas & Floating Controls */}
        <main className="relative w-full h-full">{children}</main>

        {/* Floating Bottom Nav Dock */}
        <div className="fixed bottom-0 inset-x-0 z-30 pointer-events-none pb-safe">
          <div className="w-full max-w-md mx-auto px-4 pb-4 pointer-events-auto">
            <BottomNavDock />
          </div>
        </div>

        <ToastLayer />
        <AuthModal />
        <LinkTrayModal />
        <OnboardingTutorialModal />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-warm-cream flex flex-col pb-safe">
      {/* Sticky Floating Top HUD */}
      <div className="sticky top-0 z-30 w-full pointer-events-none pt-safe">
        <div className="w-full max-w-lg mx-auto px-4 pt-3 pointer-events-auto">
          <TopHeaderPill />
        </div>
      </div>

      {/* Main Centered Page Content */}
      <main className="flex-1 w-full max-w-lg mx-auto px-4 pt-4 pb-36">
        {children}
      </main>

      {/* Floating Bottom Nav Dock */}
      <div className="fixed bottom-0 inset-x-0 z-30 pointer-events-none pb-safe">
        <div className="w-full max-w-lg mx-auto px-4 pb-4 pointer-events-auto">
          <BottomNavDock />
        </div>
      </div>

      <ToastLayer />
      <AuthModal />
      <LinkTrayModal />
      <OnboardingTutorialModal />
    </div>
  );
}

export default AppShell;
