'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Clock, Flame, Globe2, Loader2, Sparkles, Trophy, Zap } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { PastelWorldMap } from '@/components/map/PastelWorldMap';
import { TactileButton } from '@/components/ui/TactileButton';
import { getGameConfig } from '@/config/gameConfig';
import { useGame } from '@/context/GameContext';
import { useI18n } from '@/i18n';
import { playTap } from '@/lib/audio';
import { isUnknownLocationValue } from '@/lib/geo';
import { hapticImpact } from '@/lib/native';

type ChainFilter = 'all' | 'mine';

function formatTimerMmSs(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function HomePage() {
  const {
    user,
    heldLinks,
    activeChains,
    nowMs,
    nextSpawnSeconds,
    loading,
    openTray,
    signInAsGuest,
    triggerSpawn,
  } = useGame();
  const { t, language } = useI18n();
  const cfg = getGameConfig();

  const [filter, setFilter] = useState<ChainFilter>('all');
  const [selectedChainId, setSelectedChainId] = useState<string | null>(null);
  const [spawning, setSpawning] = useState(false);
  const [signingInGuest, setSigningInGuest] = useState(false);

  const visibleChains = useMemo(() => {
    if (filter === 'all') {
      return activeChains;
    }
    if (!user) {
      return [];
    }
    return activeChains.filter(
      (chain) =>
        chain.currentHolderId === user.id ||
        chain.creatorId === user.id ||
        chain.previousHolderId === user.id ||
        chain.passes?.some(
          (p) => p.toUserId === user.id || p.fromUserId === user.id,
        ),
    );
  }, [activeChains, filter, user]);

  const hasUrgentHeldLink = useMemo(() => {
    if (nowMs === 0 || heldLinks.length === 0) return false;
    return heldLinks.some((link) => {
      const totalMs = (link.durationHours + link.bonusHours) * 3600_000;
      if (totalMs <= 0) return false;
      const remainingMs = Math.max(0, Date.parse(link.expiresAt) - nowMs);
      return remainingMs / totalMs < cfg.lowTimeThresholdRatio;
    });
  }, [cfg.lowTimeThresholdRatio, heldLinks, nowMs]);

  const ctaLabel = useMemo(() => {
    if (heldLinks.length === 1) {
      return language === 'es'
        ? `${t('home.haveOneLink')} (${t('home.tapToPass')})`
        : t('home.haveOneLink');
    }
    return language === 'es'
      ? `${t('home.haveLinks', { count: heldLinks.length })} (${t('home.tapToPass')})`
      : t('home.haveLinks', { count: heldLinks.length });
  }, [heldLinks.length, language, t]);

  const cityCount = useMemo(() => {
    const keys = new Set<string>();
    for (const chain of visibleChains) {
      const validPass = [...(chain.passes ?? [])]
        .reverse()
        .find(
          (p) =>
            typeof p.lat === 'number' &&
            typeof p.lng === 'number' &&
            !(p.lat === 0 && p.lng === 0),
        );
      if (validPass) {
        keys.add(`${validPass.lat.toFixed(2)},${validPass.lng.toFixed(2)}`);
      } else if (!isUnknownLocationValue(chain.currentHolderCity)) {
        keys.add(chain.currentHolderCity!.trim().toLowerCase());
      }
    }
    return keys.size;
  }, [visibleChains]);

  const activeChainsLabel = useMemo(() => {
    const chainsText =
      visibleChains.length === 1
        ? t('home.activeChainsSingle')
        : t('home.activeChainsMany', { count: visibleChains.length });
    if (visibleChains.length > 0 && cityCount > 0) {
      const citiesText =
        cityCount === 1
          ? t('home.citySingle')
          : t('home.cityMany', { count: cityCount });
      return t('home.activeChainsInCities', {
        chains: chainsText,
        cities: citiesText,
      });
    }
    return chainsText;
  }, [cityCount, t, visibleChains.length]);

  const handleGuestQuickStart = async () => {
    if (signingInGuest) return;
    setSigningInGuest(true);
    try {
      await signInAsGuest();
    } finally {
      setSigningInGuest(false);
    }
  };

  const formattedCountdown =
    nowMs === 0 ? '--:--' : formatTimerMmSs(nextSpawnSeconds);

  const handleClaimSpawn = async () => {
    if (spawning) return;
    setSpawning(true);
    try {
      const spawned = await triggerSpawn();
      if (spawned) {
        openTray(spawned.id);
      }
    } finally {
      setSpawning(false);
    }
  };

  return (
    <AppShell fullBleed>
      {/* Full-Screen Interactive Pastel World Map */}
      <PastelWorldMap
        chains={visibleChains}
        filterMode={filter}
        currentUserId={user?.id ?? null}
        equippedThreadColor={user?.equippedThreadColor}
        selectedChainId={selectedChainId}
        onSelectChain={(chain) => setSelectedChainId(chain.id)}
        onOpenChainTray={(linkId) => openTray(linkId)}
      />

      {/* Floating Filter Chip & Global Active Chains Pill */}
      <div className="fixed top-[76px] pt-safe inset-x-0 z-20 pointer-events-none">
        <div className="w-full max-w-md mx-auto px-4 flex items-center justify-between gap-2">
          {/* Segmented Filter Pill */}
          <div
            role="group"
            aria-label="Chain filter"
            className="pointer-events-auto bg-surface-card rounded-full p-1 border-b-4 border-border-soft shadow-pill flex items-center gap-1"
          >
            <button
              type="button"
              onClick={() => {
                playTap();
                void hapticImpact('light');
                setFilter('all');
              }}
              className={[
                'px-3 py-1 rounded-full font-label text-label-sm transition-colors whitespace-nowrap',
                filter === 'all'
                  ? 'bg-soft-coral text-ink'
                  : 'text-ink-muted hover:bg-surface-subtle',
              ].join(' ')}
            >
              {t('home.filterAll')}
            </button>
            <button
              type="button"
              onClick={() => {
                playTap();
                void hapticImpact('light');
                setFilter('mine');
              }}
              className={[
                'px-3 py-1 rounded-full font-label text-label-sm transition-colors whitespace-nowrap',
                filter === 'mine'
                  ? 'bg-mint-green text-ink'
                  : 'text-ink-muted hover:bg-surface-subtle',
              ].join(' ')}
            >
              {t('home.filterMine')}
            </button>
          </div>

          {/* Active Chains Counter Pill */}
          <div className="pointer-events-auto bg-surface-card/95 rounded-full px-3 py-1.5 border-b-4 border-border-soft shadow-pill flex items-center gap-1.5 min-w-0">
            <span className="w-2 h-2 rounded-full bg-mint-green shrink-0 animate-pulse" />
            <Globe2 className="w-3.5 h-3.5 text-ink-muted shrink-0 sm:hidden" aria-hidden="true" />
            <span className="font-label text-label-sm text-ink tabular-nums sm:hidden">
              {visibleChains.length}
            </span>
            <span className="hidden sm:inline font-label text-label-sm text-ink truncate">
              {activeChainsLabel}
            </span>
          </div>
        </div>
      </div>

      {/* Floating Giant Central CTA Dock above BottomNavDock */}
      <div className="fixed bottom-[94px] pb-safe inset-x-0 z-20 pointer-events-none">
        <div className="w-full max-w-md mx-auto px-4 pointer-events-auto">
          {loading ? (
            <div className="w-full rounded-xl bg-surface-card border-b-4 border-border-soft shadow-pill px-5 py-3.5 flex items-center justify-center gap-2">
              <Sparkles className="w-4 h-4 text-coral-lip animate-spin" aria-hidden="true" />
              <span className="font-title text-title-sm text-ink-muted">
                {t('common.loading')}
              </span>
            </div>
          ) : !user ? (
            <TactileButton
              variant="coral"
              size="lg"
              fullWidth
              disabled={signingInGuest}
              onClick={() => void handleGuestQuickStart()}
            >
              {signingInGuest ? (
                <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="w-5 h-5" aria-hidden="true" />
              )}
              <span>{t('auth.guestButton')}</span>
            </TactileButton>
          ) : heldLinks.length > 0 ? (
            <motion.div
              animate={{ y: [0, -3, 0] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
              className={[
                'relative w-full',
                hasUrgentHeldLink ? 'animate-urgent-pulse' : '',
              ].join(' ')}
            >
              {hasUrgentHeldLink && (
                <span className="absolute -top-3 left-3 z-10 inline-flex items-center gap-1 rounded-full bg-terracotta text-white border-2 border-surface-card px-2.5 py-0.5 font-label text-[11px] shadow-sm">
                  <Flame className="w-3 h-3 fill-butter-yellow text-butter-yellow" aria-hidden="true" />
                  <span>{t('tray.urgentBadge')}</span>
                </span>
              )}

              <TactileButton
                variant={hasUrgentHeldLink ? 'terracotta' : 'coral'}
                size="md"
                fullWidth
                onClick={() => openTray()}
                className="py-3.5 shadow-[0_12px_26px_rgba(255,126,103,0.34)]"
              >
                <Zap className="w-5 h-5 fill-current shrink-0" aria-hidden="true" />
                <span className="truncate">{ctaLabel}</span>
              </TactileButton>

              {/* Floating Butter-Yellow Numeric Count Badge */}
              <span
                aria-hidden="true"
                className="absolute -top-2.5 -right-1.5 inline-flex items-center justify-center min-w-[32px] h-8 px-2 rounded-full bg-butter-yellow text-ink border-2 border-surface-card shadow-[0_6px_12px_rgba(50,48,46,0.16)] font-label text-label-lg tabular-nums"
              >
                {heldLinks.length}
              </span>
            </motion.div>
          ) : nowMs > 0 && nextSpawnSeconds === 0 ? (
            <div className="flex items-center gap-2">
              <TactileButton
                variant="mint"
                size="md"
                fullWidth
                disabled={spawning}
                onClick={() => void handleClaimSpawn()}
              >
                <Sparkles className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>{t('home.spawnReady')}</span>
              </TactileButton>
              <Link
                href="/leaderboard"
                onClick={() => {
                  playTap();
                  void hapticImpact('light');
                }}
                aria-label={t('nav.leaderboard')}
                className="shrink-0 inline-flex items-center justify-center w-12 h-12 rounded-xl bg-surface-card text-ink border border-border-soft border-b-4 border-b-border-soft shadow-pill hover:bg-warm-cream active:translate-y-0.5 active:border-b-2 transition-all"
              >
                <Trophy className="w-5 h-5 text-yellow-lip" aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <div className="w-full bg-surface-card rounded-xl px-3.5 py-2.5 border-2 border-border-soft border-b-4 shadow-pill flex items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={() => openTray()}
                className="flex items-center gap-2.5 min-w-0 text-left group focus-visible:outline-none"
              >
                <span className="w-9 h-9 rounded-full bg-mint-pastel border border-mint-green/40 flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4 text-light-secondary" aria-hidden="true" />
                </span>
                <span className="font-title text-title-sm text-ink truncate tabular-nums group-hover:text-coral-lip transition-colors">
                  {t('home.emptyTrayCountdown', { time: formattedCountdown })}
                </span>
              </button>

              <Link
                href="/leaderboard"
                onClick={() => {
                  playTap();
                  void hapticImpact('light');
                }}
                className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-yellow-tint hover:bg-butter-yellow/60 border border-butter-yellow border-b-2 px-3 py-1.5 font-label text-label-sm text-ink transition-colors"
              >
                <Trophy className="w-3.5 h-3.5 text-yellow-lip" aria-hidden="true" />
                <span>{t('nav.leaderboard')}</span>
              </Link>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
