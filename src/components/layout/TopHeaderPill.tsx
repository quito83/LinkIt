'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, CheckCheck, LogIn, Sparkles, Star } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { useGame } from '@/context/GameContext';
import { useI18n } from '@/i18n';
import { playTap } from '@/lib/audio';
import { hapticImpact } from '@/lib/native';

function formatRelativeTime(
  isoDate: string,
  nowMs: number,
  t: (key: string, vars?: Record<string, string | number>) => string,
): string {
  if (nowMs === 0) return '';
  const diffSec = Math.max(0, Math.floor((nowMs - Date.parse(isoDate)) / 1000));
  if (diffSec < 60) return t('common.justNow');
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return t('common.minutesAgo', { count: diffMin });
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return t('common.hoursAgo', { count: diffHr });
  const diffDays = Math.floor(diffHr / 24);
  return t('common.daysAgo', { count: diffDays });
}

export function TopHeaderPill() {
  const {
    user,
    mode,
    notifications,
    unreadCount,
    nowMs,
    openAuthModal,
    markNotificationRead,
    markAllNotificationsRead,
  } = useGame();
  const { t } = useI18n();

  const [notifOpen, setNotifOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!notifOpen) return;
    const handleOutside = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setNotifOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setNotifOpen(false);
    };
    window.addEventListener('pointerdown', handleOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      window.removeEventListener('pointerdown', handleOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [notifOpen]);

  const sortedNotifications = useMemo(
    () =>
      [...notifications].sort(
        (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
      ),
    [notifications],
  );

  const toggleNotifs = () => {
    playTap();
    void hapticImpact('light');
    setNotifOpen((prev) => !prev);
  };

  return (
    <header ref={containerRef} className="relative w-full">
      <div className="w-full bg-surface-card rounded-full px-2.5 py-1.5 border-b-4 border-border-soft shadow-pill flex items-center justify-between gap-2">
        {/* Left: Avatar + Points */}
        <div className="flex items-center gap-2 min-w-0">
          {user ? (
            <Link
              href="/profile"
              onClick={() => {
                playTap();
                void hapticImpact('light');
              }}
              aria-label={user.displayName}
              className="flex items-center gap-2 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink rounded-full"
            >
              <Avatar
                src={user.avatarUrl}
                alt={user.displayName}
                size="md"
                ringColor="border-soft-coral"
                className="transition-transform duration-button-press group-hover:scale-105"
              />
              <div className="flex items-center gap-1 bg-yellow-tint px-2.5 py-1 rounded-full border border-butter-yellow">
                <Star
                  className="w-4 h-4 text-yellow-lip fill-butter-yellow shrink-0"
                  aria-hidden="true"
                />
                <span className="font-label text-label-lg text-ink tabular-nums whitespace-nowrap">
                  {user.points} {t('common.pts')}
                </span>
              </div>
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => {
                playTap();
                openAuthModal();
              }}
              className="flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink rounded-full"
            >
              <Avatar
                src={null}
                alt="LinkIt"
                size="md"
                ringColor="border-soft-coral"
              />
              <div className="flex items-center gap-1 bg-yellow-tint px-2.5 py-1 rounded-full border border-butter-yellow">
                <Star
                  className="w-4 h-4 text-yellow-lip fill-butter-yellow shrink-0"
                  aria-hidden="true"
                />
                <span className="font-label text-label-lg text-ink tabular-nums whitespace-nowrap">
                  0 {t('common.pts')}
                </span>
              </div>
            </button>
          )}
        </div>

        {/* Right: Coins + Notification Bell + Auth/Mode Pill */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Coins */}
          <Link
            href="/profile"
            onClick={() => {
              playTap();
              void hapticImpact('light');
            }}
            aria-label={`${user?.coins ?? 0} ${t('common.coins')}`}
            className="flex items-center gap-1.5 bg-surface-subtle hover:bg-warm-sand/60 px-2.5 py-1 rounded-full border-b-2 border-border-soft transition-colors"
          >
            <span
              aria-hidden="true"
              className="w-5 h-5 rounded-full bg-butter-yellow border border-yellow-lip flex items-center justify-center text-[11px] font-mono font-bold text-ink shadow-sm shrink-0"
            >
              ¢
            </span>
            <span className="font-label text-label-lg text-ink tabular-nums">
              {user ? user.coins : 0}
            </span>
          </Link>

          {/* Notification Bell */}
          <button
            type="button"
            onClick={toggleNotifs}
            aria-label={t('home.notifications')}
            aria-expanded={notifOpen}
            className="relative w-9 h-9 rounded-full bg-surface-subtle hover:bg-warm-sand/60 border-b-2 border-border-soft flex items-center justify-center text-ink transition-transform active:translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
          >
            <Bell className="w-4 h-4 text-ink" aria-hidden="true" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-soft-coral text-ink border-2 border-surface-card font-label text-[10px] leading-none flex items-center justify-center tabular-nums shadow-sm">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {/* Auth / Sync Pill */}
          {(!user || user.isGuest || mode === 'demo') && (
            <button
              type="button"
              onClick={() => {
                playTap();
                void hapticImpact('light');
                openAuthModal();
              }}
              aria-label={t('profile.signInSave')}
              title={t('profile.signInSave')}
              className={[
                'h-9 rounded-full border-b-2 flex items-center justify-center gap-1 transition-all active:translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink',
                !user
                  ? 'px-3 bg-soft-coral border-coral-lip text-ink font-label text-label-sm'
                  : 'w-9 sm:w-auto sm:px-2.5 bg-coral-tint border-soft-coral/40 text-terracotta-ink hover:bg-soft-coral/25',
              ].join(' ')}
            >
              {!user ? (
                <>
                  <LogIn className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="whitespace-nowrap">{t('common.appName')}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5 shrink-0 text-coral-lip" aria-hidden="true" />
                  <span className="hidden sm:inline font-label text-label-sm text-ink whitespace-nowrap">
                    {mode === 'demo' ? t('common.demoMode') : t('profile.guestBadge')}
                  </span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Floating Notifications Popover */}
      <AnimatePresence>
        {notifOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="absolute right-0 mt-2.5 w-[min(344px,calc(100vw-32px))] bg-surface-card rounded-xl border-2 border-border-soft border-b-4 shadow-card z-40 overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-border-soft flex items-center justify-between gap-2 bg-warm-cream">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-coral-lip" aria-hidden="true" />
                <h3 className="font-title text-title-sm text-ink">
                  {t('home.notifications')}
                </h3>
              </div>

              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    void markAllNotificationsRead();
                  }}
                  className="inline-flex items-center gap-1 font-label text-label-sm text-light-secondary hover:underline"
                >
                  <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  {t('home.markAllRead')}
                </button>
              )}
            </div>

            <div className="max-h-[320px] overflow-y-auto divide-y divide-border-soft">
              {sortedNotifications.length === 0 ? (
                <div className="p-5 text-center">
                  <p className="font-body text-body-sm text-ink-muted">
                    {t('home.noNotifications')}
                  </p>
                </div>
              ) : (
                sortedNotifications.slice(0, 12).map((notif) => (
                  <div
                    key={notif.id}
                    onClick={() => {
                      if (!notif.read) void markNotificationRead(notif.id);
                    }}
                    className={[
                      'px-4 py-3 flex flex-col gap-1 transition-colors cursor-pointer',
                      notif.read ? 'bg-surface-card' : 'bg-coral-tint/35',
                    ].join(' ')}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {!notif.read && (
                          <span className="w-2 h-2 rounded-full bg-soft-coral shrink-0" />
                        )}
                        <p className="font-title text-label-lg text-ink truncate">
                          {notif.title}
                        </p>
                      </div>
                      <span className="font-label text-[11px] text-ink-muted shrink-0 tabular-nums">
                        {formatRelativeTime(notif.createdAt, nowMs, t)}
                      </span>
                    </div>

                    <p className="font-body text-label-sm text-ink-muted">
                      {notif.body}
                    </p>

                    <div className="flex items-center gap-2 mt-1">
                      {notif.linkCode && (
                        <Link
                          href={`/chain/${notif.linkCode}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            playTap();
                            if (!notif.read) void markNotificationRead(notif.id);
                            setNotifOpen(false);
                          }}
                          className="inline-flex"
                        >
                          <Badge variant="coral">{t('home.viewChain')}</Badge>
                        </Link>
                      )}
                      {notif.type === 'friend_request' && (
                        <Link
                          href="/friends"
                          onClick={(e) => {
                            e.stopPropagation();
                            playTap();
                            if (!notif.read) void markNotificationRead(notif.id);
                            setNotifOpen(false);
                          }}
                          className="inline-flex"
                        >
                          <Badge variant="mint">{t('nav.friends')}</Badge>
                        </Link>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

export default TopHeaderPill;
