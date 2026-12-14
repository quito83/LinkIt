'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Map as MapIcon, Trophy, User, Users } from 'lucide-react';
import { useGame } from '@/context/GameContext';
import { useI18n } from '@/i18n';
import { playTap } from '@/lib/audio';
import { hapticImpact } from '@/lib/native';

export function BottomNavDock() {
  const pathname = usePathname();
  const { friends } = useGame();
  const { t } = useI18n();

  const pendingRequests = friends.filter(
    (f) => f.status === 'pending' && f.isIncoming,
  ).length;

  const tabs = [
    {
      href: '/',
      label: t('nav.map'),
      icon: MapIcon,
      active: pathname === '/',
      badge: 0,
    },
    {
      href: '/leaderboard',
      label: t('nav.leaderboard'),
      icon: Trophy,
      active: pathname.startsWith('/leaderboard'),
      badge: 0,
    },
    {
      href: '/friends',
      label: t('nav.friends'),
      icon: Users,
      active: pathname.startsWith('/friends'),
      badge: pendingRequests,
    },
    {
      href: '/profile',
      label: t('nav.profile'),
      icon: User,
      active: pathname.startsWith('/profile'),
      badge: 0,
    },
  ];

  return (
    <nav
      aria-label="Primary navigation"
      className="w-full bg-surface-card rounded-xl p-1.5 border-b-4 border-border-soft shadow-pill grid grid-cols-4 gap-1"
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={tab.active ? 'page' : undefined}
            onClick={() => {
              playTap();
              void hapticImpact('light');
            }}
            className={[
              'relative min-w-0 flex flex-col items-center justify-center gap-0.5 py-1.5 px-0.5 sm:px-1 rounded-lg transition-all duration-button-press ease-button-press active:scale-95',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink',
              tab.active
                ? 'bg-coral-tint text-ink'
                : 'text-ink-muted hover:bg-surface-subtle',
            ].join(' ')}
          >
            <span className="relative inline-flex">
              <Icon
                className={[
                  'w-5 h-5',
                  tab.active ? 'text-light-primary' : 'text-ink-muted',
                ].join(' ')}
                strokeWidth={tab.active ? 2.4 : 2}
                aria-hidden="true"
              />
              {tab.badge > 0 && (
                <span className="absolute -top-1 -right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-soft-coral text-ink border border-surface-card font-label text-[10px] leading-none flex items-center justify-center tabular-nums">
                  {tab.badge}
                </span>
              )}
            </span>
            <span
              className={[
                'font-label text-[10.5px] sm:text-label-sm leading-tight tracking-tight whitespace-nowrap',
                tab.active ? 'text-ink' : 'text-ink-muted',
              ].join(' ')}
            >
              {tab.label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}

export default BottomNavDock;
