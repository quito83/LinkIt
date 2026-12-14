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
import type { GameNotification, Language } from '@/types/game';

function localizeNotification(
  notif: GameNotification,
  language: Language,
  t: (key: string, vars?: Record<string, string | number>) => string,
): { title: string; body: string } {
  if (language !== 'es') {
    return { title: notif.title, body: notif.body };
  }

  let title = notif.title;
  let body = notif.body;

  // Title patterns
  let m = title.match(/^Your first link #([A-Z0-9-]+) appeared!$/i);
  if (m) {
    title = `¡Apareció tu primer eslabón #${m[1]}!`;
  } else if ((m = title.match(/^New (\w+) link #([A-Z0-9-]+)!$/i))) {
    const mat = t(`materials.${m[1].toLowerCase()}`);
    title = `¡Nuevo eslabón de ${mat} #${m[2]}!`;
  } else if ((m = title.match(/^Incoming link #([A-Z0-9-]+)!$/i))) {
    title = `¡Eslabón entrante #${m[1]}!`;
  } else if ((m = title.match(/^Link #([A-Z0-9-]+) burned out!$/i))) {
    title = `¡El eslabón #${m[1]} se apagó!`;
  } else if ((m = title.match(/^Bad pass: #([A-Z0-9-]+) died$/i))) {
    title = `Mal pase: #${m[1]} se apagó`;
  } else if ((m = title.match(/^Boomerang saved #([A-Z0-9-]+)!$/i))) {
    title = `¡Boomerang salvó #${m[1]}!`;
  } else if ((m = title.match(/^New friend request from @(.+)$/i))) {
    title = `Nueva solicitud de amistad de @${m[1]}`;
  } else if ((m = title.match(/^@(.+) accepted your (?:friend )?request!$/i))) {
    title = `¡@${m[1]} aceptó tu solicitud de amistad!`;
  } else if ((m = title.match(/^@(.+) claimed #([A-Z0-9-]+)!$/i))) {
    title = `¡@${m[1]} atrapó #${m[2]}!`;
  } else if ((m = title.match(/^Someone cheered #([A-Z0-9-]+)!$/i))) {
    title = `¡Alguien alentó #${m[1]}!`;
  } else if ((m = title.match(/^Boop! @(.+) nudged you!$/i))) {
    title = `¡Toque! @${m[1]} te llamó`;
  }

  // Body patterns
  let bm = body.match(/^Pass this (\w+) link before the timer hits zero\.$/i);
  if (bm) {
    const mat = t(`materials.${bm[1].toLowerCase()}`);
    body = `Pasá este eslabón de ${mat} antes de que el reloj llegue a cero.`;
  } else if ((bm = body.match(/^A fresh (\d+)h link just spawned in your inbox\.$/i))) {
    body = `Acaba de aparecer un nuevo eslabón de ${bm[1]}h en tu bandeja.`;
  } else if ((bm = body.match(/^@(\S+) passed you a (\w+) link from (.+)\.$/i))) {
    const mat = t(`materials.${bm[2].toLowerCase()}`);
    const cityText = bm[3] === 'Unknown' ? 'Sin ubicación' : bm[3];
    body = `@${bm[1]} te pasó un eslabón de ${mat} desde ${cityText}.`;
  } else if ((bm = body.match(/^The timer reached zero in your hands \(([^)]+)\)\.$/i))) {
    body = `El reloj llegó a cero en tus manos (${bm[1]}).`;
  } else if ((bm = body.match(/^The player you passed #([A-Z0-9-]+) to let it expire \(([^)]+)\)\.$/i))) {
    body = `El jugador al que le pasaste #${bm[1]} lo dejó apagar (${bm[2]}).`;
  } else if ((bm = body.match(/^@(\S+) ran out of time, so #([A-Z0-9-]+) bounced back to you with \+(\d+)h!$/i))) {
    body = `A @${bm[1]} se le acabó el tiempo, así que #${bm[2]} volvió a tus manos con +${bm[3]}h.`;
  } else if ((bm = body.match(/^(.+) \(([^)]+)\) wants to link up!$/i))) {
    const cityText = bm[2] === 'Unknown' ? 'Sin ubicación' : bm[2];
    const nameText = bm[1] === 'Traveler' ? 'Viajero' : bm[1];
    body = `${nameText} (${cityText}) quiere sumarse a tus amigos.`;
  } else if ((bm = body.match(/^Your invite worked! You earned \+(\d+) pts and \+(\d+) coins\.$/i))) {
    body = `¡Tu invitación funcionó! Ganaste +${bm[1]} pts y +${bm[2]} monedas.`;
  } else if ((bm = body.match(/^@(\S+) cheered your active chain \((\d+) total cheers\)\.$/i))) {
    body = `@${bm[1]} alentó tu cadena activa (${bm[2]} alientos en total).`;
  } else if ((bm = body.match(/^Open LinkIt and pass a link to keep your (\d+)-day streak alive!$/i))) {
    body = `Abrí LinkIt y pasá un eslabón para mantener viva tu racha de ${bm[1]} días.`;
  } else if (/^You can now pass links back and forth to build a streak\.$/i.test(body)) {
    body = 'Ya pueden pasarse eslabones para sumar racha diaria.';
  } else if (/^Send them a link to start your daily streak\.$/i.test(body)) {
    body = 'Mandale un eslabón para empezar su racha diaria.';
  }

  return { title, body };
}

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
  const { t, language } = useI18n();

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
    const willOpen = !notifOpen;
    setNotifOpen(willOpen);
    if (willOpen && unreadCount > 0) {
      void markAllNotificationsRead();
    }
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
                  <span className="whitespace-nowrap">{t('auth.signInButton')}</span>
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
                sortedNotifications.slice(0, 12).map((notif) => {
                  const localized = localizeNotification(notif, language, t);
                  return (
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
                            {localized.title}
                          </p>
                        </div>
                        <span className="font-label text-[11px] text-ink-muted shrink-0 tabular-nums">
                          {formatRelativeTime(notif.createdAt, nowMs, t)}
                        </span>
                      </div>

                      <p className="font-body text-label-sm text-ink-muted">
                        {localized.body}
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
                  );
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

export default TopHeaderPill;
