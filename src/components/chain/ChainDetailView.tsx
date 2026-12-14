'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Clock,
  Flame,
  Heart,
  Plane,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { MiniRouteMap } from '@/components/map/MiniRouteMap';
import { ShareCardModal } from '@/components/share/ShareCardModal';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { TactileButton } from '@/components/ui/TactileButton';
import {
  DEFAULT_LINK_SKIN_ID,
  MATERIAL_METADATA,
  getCosmeticById,
  getGameConfig,
} from '@/config/gameConfig';
import { useGame } from '@/context/GameContext';
import { useI18n } from '@/i18n';
import { playTap } from '@/lib/audio';
import { countryFlagEmoji, formatCityLabel, formatDistanceKm } from '@/lib/geo';
import { hapticImpact } from '@/lib/native';
import { buildChainCanonicalUrl, isLinkUrgent } from '@/lib/og';
import type { ChainDetail, LinkPass } from '@/types/game';

export interface ChainDetailViewProps {
  code: string;
  initialDetail: ChainDetail | null;
}

function formatCountdownDisplay(
  expiresAtIso: string,
  status: 'active' | 'dead',
  nowMs: number,
  expiredLabel: string,
): string {
  if (status === 'dead') return expiredLabel;
  if (nowMs === 0) return '--:--';
  const remainingMs = Date.parse(expiresAtIso) - nowMs;
  if (!Number.isFinite(remainingMs) || remainingMs <= 0) {
    return expiredLabel;
  }
  const totalSec = Math.floor(remainingMs / 1000);
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  if (hours >= 1) {
    return `${hours}h ${String(minutes).padStart(2, '0')}m`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function formatRelativeHopTime(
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

function formatHopKm(km: number): string {
  if (!Number.isFinite(km) || km <= 0) return '0';
  if (km >= 100) return Math.round(km).toLocaleString('en-US');
  return String(Math.round(km * 10) / 10);
}

export function ChainDetailView({ code, initialDetail }: ChainDetailViewProps) {
  const router = useRouter();
  const { language, t } = useI18n();
  const {
    user,
    nowMs,
    activeChains,
    heldLinks,
    getChainDetail,
    cheerChain,
    openTray,
    openAuthModal,
  } = useGame();

  const cfg = getGameConfig();
  const [detail, setDetail] = useState<ChainDetail | null>(initialDetail);
  const [checkingClient, setCheckingClient] = useState<boolean>(!initialDetail);
  const [cheering, setCheering] = useState<boolean>(false);
  const [shareOpen, setShareOpen] = useState<boolean>(false);

  const syncLiveDetail = useCallback(async () => {
    try {
      const fresh = await getChainDetail(code);
      if (fresh) {
        setDetail(fresh);
      }
    } catch {
      // Keep SSR detail if live lookup fails
    } finally {
      setCheckingClient(false);
    }
  }, [code, getChainDetail]);

  useEffect(() => {
    void syncLiveDetail();
  }, [syncLiveDetail, activeChains, heldLinks, user?.id]);

  const handleBack = () => {
    playTap();
    void hapticImpact('light');
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
      return;
    }
    router.push('/');
  };

  const handleCheer = async () => {
    if (!detail || detail.hasCheeredToday || cheering) return;
    if (!user) {
      openAuthModal();
      return;
    }
    setCheering(true);
    try {
      const result = await cheerChain(detail.link.id);
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              hasCheeredToday: true,
              link: {
                ...prev.link,
                cheersCount: result.cheersCount,
              },
            }
          : prev,
      );
      await syncLiveDetail();
    } catch {
      // Error toast is already surfaced by GameContext
    } finally {
      setCheering(false);
    }
  };

  const shareUrl = useMemo(() => {
    const targetCode = detail?.link.shortCode || code;
    if (typeof window !== 'undefined' && window.location?.origin) {
      return `${window.location.origin}/chain/${encodeURIComponent(targetCode)}`;
    }
    return buildChainCanonicalUrl(targetCode, 'chain');
  }, [code, detail?.link.shortCode]);

  const orderedHops = useMemo(() => {
    if (!detail) return [];
    const sortedAsc = [...detail.passes].sort(
      (a, b) => Date.parse(a.passedAt) - Date.parse(b.passedAt),
    );
    return sortedAsc.reverse();
  }, [detail]);

  if (!detail && checkingClient) {
    return (
      <AppShell>
        <div className="flex flex-col gap-4 animate-pulse pt-2">
          <div className="flex items-center justify-between gap-2">
            <div className="w-11 h-11 rounded-full bg-surface-subtle" />
            <div className="h-7 w-44 rounded-full bg-surface-subtle" />
            <div className="h-7 w-20 rounded-full bg-surface-subtle" />
          </div>
          <div className="w-full h-48 rounded-xl bg-ocean-blue/50 border-b-4 border-border-soft" />
          <div className="grid grid-cols-3 gap-2">
            <div className="h-20 rounded-xl bg-surface-card border border-border-soft" />
            <div className="h-20 rounded-xl bg-surface-card border border-border-soft" />
            <div className="h-20 rounded-xl bg-yellow-tint border border-butter-yellow" />
          </div>
          <div className="h-48 rounded-xl bg-surface-card border border-border-soft" />
        </div>
      </AppShell>
    );
  }

  if (!detail) {
    return (
      <AppShell>
        <div className="flex flex-col items-center text-center gap-4 py-8">
          <div className="w-16 h-16 rounded-full bg-coral-tint border-2 border-soft-coral/50 flex items-center justify-center text-2xl">
            🔗
          </div>
          <div className="flex flex-col gap-1.5 max-w-xs">
            <h1 className="font-headline text-display-lg-mobile text-ink">
              {t('chain.notFound')}
            </h1>
            <p className="font-body text-body-sm text-ink-muted">
              {t('chain.notFoundBody')}
            </p>
          </div>
          <Link
            href="/"
            onClick={() => {
              playTap();
              void hapticImpact('light');
            }}
            className="w-full max-w-xs inline-flex items-center justify-center font-title rounded-xl select-none active:translate-y-0.5 active:border-b-2 transition-all duration-button-press ease-button-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-warm-cream bg-soft-coral text-ink border-b-4 border-coral-lip shadow-[0_8px_20px_rgba(255,126,103,0.28)] hover:brightness-[1.03] px-6 py-4 text-title-lg gap-2.5 min-h-[56px] text-center"
          >
            {t('claim.backToMap')}
          </Link>
        </div>
      </AppShell>
    );
  }

  const { link, passes, hasCheeredToday } = detail;
  const materialMeta = MATERIAL_METADATA[link.material] ?? MATERIAL_METADATA.wood;

  const isExpired =
    link.status === 'dead' ||
    (nowMs > 0 && Date.parse(link.expiresAt) <= nowMs);
  const urgent = nowMs > 0 ? isLinkUrgent(link, nowMs) : false;
  const isUserHolding = Boolean(user && user.id === link.currentHolderId && !isExpired);

  const countdownLabel = formatCountdownDisplay(
    link.expiresAt,
    isExpired ? 'dead' : link.status,
    nowMs,
    t('chain.expired'),
  );

  const getHopSubtitle = (
    pass: LinkPass,
    indexInReversed: number,
  ): string => {
    const isMostRecent = indexInReversed === 0;
    if (isMostRecent && !isExpired) {
      return t('chain.holdingNow');
    }
    if (pass.passType === 'spawn') {
      return t('chain.startedChain');
    }
    if (pass.passType === 'boomerang_return') {
      return t('chain.boomerangReturn', { km: formatHopKm(pass.distanceKm) });
    }
    if (pass.passType === 'invite_claim') {
      return t('chain.inviteClaim', { km: formatHopKm(pass.distanceKm) });
    }
    return t('chain.passedKm', { km: formatHopKm(pass.distanceKm) });
  };

  return (
    <AppShell>
      <div className="flex flex-col gap-4">
        {/* Contextual Header: Back Button, Chain ID, Active/Dead Badge & Quick Share */}
        <header className="w-full flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={handleBack}
            aria-label={t('common.back')}
            className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-card text-ink border border-border-soft border-b-4 shadow-pill transition-transform duration-button-press ease-button-press active:translate-y-0.5 active:border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink shrink-0"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>

          <div className="flex flex-col items-center min-w-0">
            <h1 className="font-headline text-headline-md text-ink text-center leading-tight truncate">
              {t('chain.title', { code: link.shortCode })}
            </h1>
            <span
              className={`mt-0.5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-label text-[11px] border border-border-soft/80 ${materialMeta.badgeBgClass} ${materialMeta.badgeTextClass}`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: materialMeta.accentHex }}
                aria-hidden="true"
              />
              {materialMeta.label[language] ?? t(`materials.${link.material}`)}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <Badge variant={isExpired ? 'terracotta' : urgent ? 'coral' : 'mint'}>
              <span
                className={`w-2 h-2 rounded-full ${
                  isExpired
                    ? 'bg-terracotta'
                    : urgent
                      ? 'bg-soft-coral animate-pulse'
                      : 'bg-mint-lip'
                }`}
                aria-hidden="true"
              />
              {isExpired
                ? t('chain.dead')
                : urgent
                  ? t('tray.urgentBadge')
                  : t('chain.active')}
            </Badge>

            <button
              type="button"
              onClick={() => {
                playTap();
                setShareOpen(true);
              }}
              aria-label={t('chain.shareChain')}
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface-card text-ink border border-border-soft border-b-4 shadow-sm transition-transform duration-button-press ease-button-press active:translate-y-0.5 active:border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
            >
              <Share2 className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Mini Stylized Pastel Route Map Card */}
        <section aria-label="Chain route map" className="relative w-full">
          <MiniRouteMap
            passes={passes}
            threadColor={link.threadColorId}
          />

          {/* Top-left Boomerang / Bonus Badges */}
          <div className="absolute top-3 left-3 flex items-center gap-1.5 flex-wrap pointer-events-none">
            {link.hasBoomerang && (
              <span className="inline-flex items-center gap-1 rounded-full bg-butter-yellow border border-yellow-lip px-2.5 py-0.5 font-label text-[11px] font-bold text-ink shadow-sm">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                {t('tray.boomerangActive')}
              </span>
            )}
            {link.bonusHours > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-yellow-tint border border-butter-yellow px-2 py-0.5 font-mono text-[11px] font-bold text-ink shadow-sm">
                <Clock className="w-3 h-3" aria-hidden="true" />+{link.bonusHours}
                {t('common.hours')}
              </span>
            )}
          </div>

          {/* Floating Distance Pill */}
          <div className="absolute bottom-3 right-3 bg-surface-card px-3 py-1 rounded-full border border-border-soft shadow-[0_4px_12px_rgba(50,48,46,0.12)] flex items-center gap-1.5 pointer-events-none">
            <Plane className="w-3.5 h-3.5 text-soft-coral" aria-hidden="true" />
            <span className="font-label text-label-sm text-ink tabular-nums">
              {formatDistanceKm(link.totalDistanceKm)}
            </span>
          </div>
        </section>

        {/* 3-Column Metrics Strip */}
        <section
          aria-label="Chain summary metrics"
          className="w-full grid grid-cols-3 items-stretch gap-2"
        >
          <div className="h-full bg-surface-card rounded-xl p-2.5 border border-border-soft border-b-4 shadow-[0_6px_16px_rgba(50,48,46,0.05)] flex flex-col items-center justify-center text-center">
            <span className="font-headline text-headline-md text-ink tabular-nums leading-tight">
              {link.uniqueHoldersCount}
            </span>
            <span className="font-label text-label-sm text-ink-muted">
              {link.uniqueHoldersCount === 1 ? t('chain.person') : t('chain.people')}
            </span>
          </div>

          <div className="h-full bg-surface-card rounded-xl p-2.5 border border-border-soft border-b-4 shadow-[0_6px_16px_rgba(50,48,46,0.05)] flex flex-col items-center justify-center text-center">
            <span className="font-headline text-headline-md text-ink tabular-nums leading-tight">
              {link.uniqueCountriesCount}
            </span>
            <span className="font-label text-label-sm text-ink-muted">
              {link.uniqueCountriesCount === 1 ? t('chain.country') : t('chain.countries')}
            </span>
          </div>

          <div
            className={[
              'h-full rounded-xl p-2.5 border border-b-4 flex flex-col items-center justify-center text-center transition-colors',
              isExpired || urgent
                ? 'bg-terracotta-tint border-terracotta border-b-terracotta-ink shadow-[0_6px_16px_rgba(230,92,79,0.18)]'
                : 'bg-yellow-tint border-butter-yellow border-b-yellow-lip shadow-[0_6px_16px_rgba(255,209,102,0.18)]',
              urgent ? 'animate-urgent-pulse' : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <span
              className={`font-mono font-bold text-title-sm tabular-nums leading-tight ${
                isExpired || urgent ? 'text-terracotta-ink' : 'text-ink'
              }`}
            >
              {countdownLabel}
            </span>
            <span
              className={`font-label text-label-sm mt-0.5 ${
                isExpired || urgent ? 'text-terracotta-ink/90' : 'text-ink-muted'
              }`}
            >
              {isExpired ? t('chain.dead') : t('chain.remaining')}
            </span>
          </div>
        </section>

        {/* Compact Artwork + Origin & Pass Prompt if user holds this link */}
        <section className="w-full bg-surface-card rounded-xl p-3.5 border border-border-soft border-b-4 shadow-sm flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div
              className={`w-14 h-14 rounded-2xl border border-border-soft flex items-center justify-center shrink-0 overflow-hidden ${materialMeta.badgeBgClass}`}
            >
              <img
                src={
                  (link.skinId &&
                    link.skinId !== DEFAULT_LINK_SKIN_ID &&
                    getCosmeticById(link.skinId)?.assetUrl) ||
                  materialMeta.assetUrl
                }
                alt={materialMeta.label[language] ?? t(`materials.${link.material}`)}
                className="w-12 h-12 object-contain"
                draggable={false}
              />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-title text-title-sm text-ink leading-snug">
                {t('tray.createdBy', {
                  username: detail.creator?.username || link.creatorUsername || 'player',
                  city: formatCityLabel(detail.creator?.city || link.creatorCity, language),
                })}
              </span>
              <span className="font-label text-label-sm text-ink-muted mt-0.5 leading-snug">
                {link.uniqueCitiesCount}{' '}
                {link.uniqueCitiesCount === 1
                  ? t('common.city')
                  : t('common.cities')}{' '}
                • {link.cheersCount}{' '}
                {link.cheersCount === 1
                  ? t('chain.cheerWordSingle')
                  : t('chain.cheerWordPlural')}
              </span>
            </div>
          </div>

          {isUserHolding && (
            <TactileButton
              variant={urgent ? 'terracotta' : 'mint'}
              size="sm"
              onClick={() => openTray(link.id)}
              className="shrink-0"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('home.tapToPass')}</span>
            </TactileButton>
          )}
        </section>

        {/* Recent Hops (Live Trail) Timeline */}
        <section
          aria-label="Chain journey stops"
          className="w-full bg-surface-card rounded-xl p-4 border border-border-soft border-b-4 shadow-card flex flex-col gap-2.5"
        >
          <div className="flex items-center justify-between gap-2 pb-1">
            <h2 className="font-title text-title-sm text-ink">
              {t('chain.recentHops')}
            </h2>
            <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-ink-muted">
              {!isExpired && (
                <span className="w-2 h-2 rounded-full bg-mint-green animate-pulse" aria-hidden="true" />
              )}
              {t('chain.liveTrail')}
            </span>
          </div>

          <div className="flex flex-col divide-y divide-border-soft">
            {orderedHops.map((pass, idx) => {
              const isCurrent = idx === 0 && !isExpired;
              const isOrigin = pass.passType === 'spawn';
              const ringClass = isCurrent
                ? 'border-butter-yellow'
                : isOrigin
                  ? 'border-soft-coral'
                  : 'border-mint-green';
              const handle = pass.toUsername || 'player';
              const flag = countryFlagEmoji(pass.countryCode);
              const relativeTime = formatRelativeHopTime(pass.passedAt, nowMs, t);

              return (
                <div
                  key={pass.id}
                  className="flex items-center justify-between gap-2.5 py-2.5 first:pt-1 last:pb-1"
                >
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                    <Avatar
                      src={pass.toAvatarUrl}
                      alt={`${handle} in ${pass.city}`}
                      size="md"
                      online={isCurrent}
                      ringColor={ringClass}
                    />
                    <div className="flex flex-col min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-1.5 font-label text-label-sm sm:text-label-lg text-ink leading-snug">
                        <span>
                          {formatCityLabel(pass.city, language)}
                          {pass.countryCode && pass.countryCode !== 'XX'
                            ? `, ${pass.countryCode}`
                            : ''}{' '}
                          <span aria-hidden="true">{flag}</span>
                        </span>
                        <span className="text-ink-muted font-label text-label-sm">
                          • @{handle}
                        </span>
                      </div>
                      <span
                        className={`font-label text-label-sm leading-snug ${
                          isCurrent ? 'text-light-secondary' : 'text-ink-muted'
                        }`}
                      >
                        {getHopSubtitle(pass, idx)}
                      </span>
                    </div>
                  </div>

                  <span className="font-label text-label-sm text-ink-muted shrink-0 tabular-nums">
                    {relativeTime || '—'}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Action Footer: Cheer on Chain (+1 pt) & Share Chain */}
        <footer className="w-full flex flex-col sm:flex-row gap-2.5 pt-1">
          <TactileButton
            variant={hasCheeredToday ? 'mint' : urgent ? 'terracotta' : 'coral'}
            size="lg"
            fullWidth
            disabled={hasCheeredToday || cheering}
            onClick={handleCheer}
            className="flex-1"
          >
            {hasCheeredToday ? (
              <>
                <Sparkles className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>{t('chain.cheeredToday')}</span>
              </>
            ) : (
              <>
                {urgent ? (
                  <Flame className="w-5 h-5 shrink-0" aria-hidden="true" />
                ) : (
                  <Heart className="w-5 h-5 shrink-0 fill-current" aria-hidden="true" />
                )}
                <span>{t('chain.cheer', { pts: cfg.points.cheerChain })}</span>
              </>
            )}
          </TactileButton>

          <TactileButton
            variant="cream"
            size="lg"
            onClick={() => setShareOpen(true)}
            className="sm:w-auto shrink-0"
          >
            <Share2 className="w-5 h-5 shrink-0 text-soft-coral" aria-hidden="true" />
            <span>{t('chain.shareChain')}</span>
          </TactileButton>
        </footer>
      </div>

      <ShareCardModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        link={link}
        shareUrl={shareUrl}
        mode="chain"
      />
    </AppShell>
  );
}

export default ChainDetailView;
