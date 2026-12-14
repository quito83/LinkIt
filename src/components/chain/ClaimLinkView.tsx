'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Flame,
  Globe,
  MapPin,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import { LinkMaterialArtwork } from '@/components/gameplay/LinkMaterialArtwork';
import { AppShell } from '@/components/layout/AppShell';
import { MiniRouteMap } from '@/components/map/MiniRouteMap';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { TactileButton } from '@/components/ui/TactileButton';
import { MATERIAL_METADATA } from '@/config/gameConfig';
import { useGame } from '@/context/GameContext';
import { useI18n } from '@/i18n';
import { playTap } from '@/lib/audio';
import {
  countryFlagEmoji,
  formatCityLabel,
  formatCountryLabel,
  formatDistanceKm,
} from '@/lib/geo';
import { hapticImpact } from '@/lib/native';
import { isLinkUrgent } from '@/lib/og';
import type { ChainDetail } from '@/types/game';

const LINK_TACTILE_BASE =
  'inline-flex items-center justify-center font-title rounded-xl select-none active:translate-y-0.5 active:border-b-2 transition-all duration-button-press ease-button-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-warm-cream text-center';

const LINK_VARIANT_CORAL =
  'bg-soft-coral text-ink border-b-4 border-coral-lip shadow-[0_8px_20px_rgba(255,126,103,0.28)] hover:brightness-[1.03]';
const LINK_VARIANT_CREAM =
  'bg-surface-card text-ink border border-border-soft border-b-4 border-b-border-soft shadow-sm hover:bg-warm-cream';
const LINK_VARIANT_SUBTLE =
  'bg-surface-subtle text-ink border-b-4 border-border-soft hover:bg-warm-sand/60';

const LINK_SIZE_SM = 'px-3.5 py-2 text-label-sm gap-1.5 min-h-[36px]';
const LINK_SIZE_MD = 'px-5 py-3 text-title-sm gap-2 min-h-[46px]';
const LINK_SIZE_LG = 'px-6 py-4 text-title-lg gap-2.5 min-h-[56px]';

export interface ClaimLinkViewProps {
  code: string;
  initialDetail: ChainDetail | null;
}

function formatClaimCountdown(
  expiresAtIso: string,
  status: 'active' | 'dead',
  nowMs: number,
  expiredLabel: string,
): string {
  if (status === 'dead') return expiredLabel;
  if (nowMs === 0) return '--:--:--';
  const remainingMs = Date.parse(expiresAtIso) - nowMs;
  if (!Number.isFinite(remainingMs) || remainingMs <= 0) {
    return expiredLabel;
  }
  const totalSec = Math.floor(remainingMs / 1000);
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return [hours, minutes, seconds]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
}

export function ClaimLinkView({ code, initialDetail }: ClaimLinkViewProps) {
  const router = useRouter();
  const { language, t } = useI18n();
  const {
    user,
    nowMs,
    getChainDetail,
    claimLink,
    signInAsGuest,
    openTray,
    showToast,
  } = useGame();

  const [detail, setDetail] = useState<ChainDetail | null>(initialDetail);
  const [checkingClient, setCheckingClient] = useState<boolean>(!initialDetail);
  const [claiming, setClaiming] = useState<boolean>(false);
  const [claimError, setClaimError] = useState<string | null>(null);

  const syncLiveDetail = useCallback(async () => {
    try {
      const fresh = await getChainDetail(code);
      if (fresh) {
        setDetail(fresh);
      }
    } catch {
      // Keep SSR detail if live query fails
    } finally {
      setCheckingClient(false);
    }
  }, [code, getChainDetail]);

  useEffect(() => {
    void syncLiveDetail();
  }, [syncLiveDetail, user?.id]);

  const handleCatch = async () => {
    if (claiming) return;
    setClaimError(null);
    setClaiming(true);

    try {
      if (!user) {
        await signInAsGuest();
      }
      const claimed = await claimLink(code);
      showToast({
        type: 'success',
        title: t('claim.caughtSuccess', { code: claimed.link.shortCode }),
      });
      openTray(claimed.link.id);
      router.push('/');
    } catch (err) {
      const message = err instanceof Error ? err.message : t('claim.alreadyClaimed');
      setClaimError(message);
      await syncLiveDetail();
    } finally {
      setClaiming(false);
    }
  };

  if (!detail && checkingClient) {
    return (
      <AppShell>
        <div className="flex flex-col gap-4 animate-pulse pt-2">
          <div className="h-64 rounded-xl bg-surface-card border border-border-soft" />
          <div className="h-14 rounded-xl bg-soft-coral/50" />
        </div>
      </AppShell>
    );
  }

  if (!detail) {
    return (
      <AppShell>
        <div className="bg-surface-card rounded-xl p-6 border border-border-soft border-b-4 shadow-card flex flex-col items-center text-center gap-4">
          <div className="w-16 h-16 rounded-full bg-coral-tint border-2 border-soft-coral/50 flex items-center justify-center">
            <AlertTriangle className="w-8 h-8 text-coral-lip" aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-1.5">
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
            className={`${LINK_TACTILE_BASE} ${LINK_VARIANT_CORAL} ${LINK_SIZE_LG} w-full`}
          >
            {t('claim.backToMap')}
          </Link>
        </div>
      </AppShell>
    );
  }

  const { link, passes, currentHolder } = detail;
  const materialMeta = MATERIAL_METADATA[link.material] ?? MATERIAL_METADATA.wood;

  const isExpired =
    link.status === 'dead' ||
    (nowMs > 0 && Date.parse(link.expiresAt) <= nowMs);
  const urgent = nowMs > 0 ? isLinkUrgent(link, nowMs) : false;
  const isAlreadyHolder = Boolean(user && user.id === link.currentHolderId);
  const countdownText = formatClaimCountdown(
    link.expiresAt,
    isExpired ? 'dead' : link.status,
    nowMs,
    t('chain.expired'),
  );

  const senderUsername =
    currentHolder?.username || link.currentHolderUsername || 'player';
  const senderCity = formatCityLabel(
    currentHolder?.city || link.currentHolderCity,
    language,
  );
  const senderCountryCode =
    currentHolder?.countryCode || link.currentHolderCountryCode || 'XX';
  const senderCountry = formatCountryLabel(
    currentHolder?.country || link.currentHolderCountry,
    senderCountryCode,
    language,
  );
  const senderAvatar =
    currentHolder?.avatarUrl || link.currentHolderAvatarUrl || null;

  // Expired / Dead fallback state
  if (isExpired) {
    return (
      <AppShell>
        <div className="flex flex-col gap-4">
          <section className="rounded-xl bg-terracotta-tint border-2 border-terracotta border-b-4 border-b-terracotta-ink p-5 shadow-card flex flex-col items-center text-center gap-4">
            <Badge variant="terracotta">
              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
              {t('chain.dead')}
            </Badge>

            <LinkMaterialArtwork
              material={link.material}
              skinId={link.skinId}
              isUrgent={true}
              size="md"
              className="opacity-85"
            />

            <div className="flex flex-col gap-1.5">
              <h1 className="font-headline text-display-lg-mobile text-terracotta-ink">
                {t('claim.expiredTitle', { code: link.shortCode })}
              </h1>
              <p className="font-body text-body-sm text-ink">
                {t('claim.expiredBody')}
              </p>
            </div>

            <div className="w-full grid grid-cols-3 gap-2 pt-1">
              <div className="rounded-xl bg-surface-card border border-border-soft p-2.5 text-center">
                <div className="font-headline text-headline-md text-ink tabular-nums">
                  {link.uniqueHoldersCount}
                </div>
                <div className="font-label text-label-sm text-ink-muted">
                  {link.uniqueHoldersCount === 1 ? t('chain.person') : t('chain.people')}
                </div>
              </div>
              <div className="rounded-xl bg-surface-card border border-border-soft p-2.5 text-center">
                <div className="font-headline text-headline-md text-ink tabular-nums">
                  {link.uniqueCountriesCount}
                </div>
                <div className="font-label text-label-sm text-ink-muted">
                  {link.uniqueCountriesCount === 1 ? t('chain.country') : t('chain.countries')}
                </div>
              </div>
              <div className="rounded-xl bg-surface-card border border-border-soft p-2.5 text-center">
                <div className="font-title text-title-sm text-ink tabular-nums">
                  {formatDistanceKm(link.totalDistanceKm)}
                </div>
                <div className="font-label text-label-sm text-ink-muted">
                  {t('chain.distance')}
                </div>
              </div>
            </div>

            <div className="w-full flex flex-col gap-2.5 pt-2">
              <Link
                href="/"
                onClick={() => {
                  playTap();
                  void hapticImpact('light');
                }}
                className={`${LINK_TACTILE_BASE} ${LINK_VARIANT_CORAL} ${LINK_SIZE_LG} w-full`}
              >
                <span>{t('claim.backToMap')}</span>
                <ArrowRight className="w-5 h-5" aria-hidden="true" />
              </Link>
              <Link
                href={`/chain/${link.shortCode}`}
                onClick={() => {
                  playTap();
                  void hapticImpact('light');
                }}
                className={`${LINK_TACTILE_BASE} ${LINK_VARIANT_CREAM} ${LINK_SIZE_MD} w-full`}
              >
                {t('claim.viewChainDetail')}
              </Link>
            </div>
          </section>
        </div>
      </AppShell>
    );
  }

  // Already held by current player
  if (isAlreadyHolder) {
    return (
      <AppShell>
        <div className="flex flex-col gap-4">
          <section className="rounded-xl bg-mint-pastel border-2 border-mint-green border-b-4 border-b-mint-lip p-5 shadow-card flex flex-col items-center text-center gap-4">
            <Badge variant="mint">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              #{link.shortCode}
            </Badge>

            <LinkMaterialArtwork
              material={link.material}
              skinId={link.skinId}
              hasBoomerang={link.hasBoomerang}
              bonusHours={link.bonusHours}
              isUrgent={urgent}
              size="lg"
            />

            <h1 className="font-headline text-display-lg-mobile text-ink">
              {t('claim.alreadyHolding', { code: link.shortCode })}
            </h1>

            <div className="inline-flex items-center gap-2 rounded-full bg-surface-card px-4 py-2 border border-border-soft shadow-sm">
              <Clock
                className={`w-4 h-4 ${urgent ? 'text-terracotta' : 'text-soft-coral'}`}
                aria-hidden="true"
              />
              <span className="font-mono font-bold text-title-lg tabular-nums text-ink">
                {countdownText}
              </span>
            </div>

            <div className="w-full flex flex-col gap-2.5 pt-1">
              <TactileButton
                variant={urgent ? 'terracotta' : 'coral'}
                size="lg"
                fullWidth
                onClick={() => {
                  openTray(link.id);
                  router.push('/');
                }}
              >
                <Zap className="w-5 h-5" aria-hidden="true" />
                <span>{t('home.tapToPass')}</span>
              </TactileButton>

              <Link
                href={`/chain/${link.shortCode}`}
                onClick={() => {
                  playTap();
                  void hapticImpact('light');
                }}
                className={`${LINK_TACTILE_BASE} ${LINK_VARIANT_CREAM} ${LINK_SIZE_MD} w-full`}
              >
                {t('claim.viewChainDetail')}
              </Link>
            </div>
          </section>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="flex flex-col gap-4">
        {/* Main Viral Catch Hero Card */}
        <section
          className={[
            'rounded-xl border-2 border-b-4 p-5 shadow-card flex flex-col items-center text-center gap-4 transition-colors',
            urgent
              ? 'bg-terracotta-tint border-terracotta border-b-terracotta-ink'
              : 'bg-surface-card border-border-soft',
          ].join(' ')}
        >
          {/* Status + Material Pills */}
          <div className="w-full flex items-center justify-between gap-2">
            <Badge variant={urgent ? 'terracotta' : 'coral'}>
              {urgent ? (
                <Flame className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Zap className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              {urgent ? t('tray.urgentBadge') : `#${link.shortCode}`}
            </Badge>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 border border-border-soft font-label text-label-sm ${materialMeta.badgeBgClass} ${materialMeta.badgeTextClass}`}
            >
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: materialMeta.accentHex }}
                aria-hidden="true"
              />
              {materialMeta.label[language] ?? t(`materials.${link.material}`)}
            </span>
          </div>

          {/* 3D Link Artwork */}
          <LinkMaterialArtwork
            material={link.material}
            skinId={link.skinId}
            hasBoomerang={link.hasBoomerang}
            bonusHours={link.bonusHours}
            isUrgent={urgent}
            size="lg"
          />

          {/* Headline & Subtitle */}
          <div className="flex flex-col gap-1.5">
            <h1 className="font-headline text-display-lg-mobile text-ink leading-tight">
              {t('claim.title', { code: link.shortCode })}
            </h1>
            <p className="font-body text-body-sm text-ink-muted max-w-sm">
              {t('claim.subtitle')}
            </p>
          </div>

          {/* Sender Info Strip */}
          <div className="w-full rounded-xl bg-warm-cream border border-border-soft p-3 flex items-center gap-3 text-left">
            <Avatar
              src={senderAvatar}
              alt={senderUsername}
              size="md"
              online={true}
              ringColor="border-soft-coral"
            />
            <div className="min-w-0 flex-1">
              <p className="font-label text-label-lg text-ink leading-snug">
                {t('claim.passedFrom', {
                  username: senderUsername,
                  city: senderCity,
                  country: senderCountry,
                })}{' '}
                <span aria-hidden="true">
                  {countryFlagEmoji(senderCountryCode)}
                </span>
              </p>
            </div>
          </div>

          {/* Live Hydration-Safe Countdown Clock */}
          <div
            className={[
              'w-full rounded-xl px-4 py-3 border border-b-4 flex items-center justify-between gap-3',
              urgent
                ? 'bg-surface-card border-terracotta border-b-terracotta-ink animate-urgent-pulse'
                : 'bg-yellow-tint border-butter-yellow border-b-yellow-lip',
            ].join(' ')}
          >
            <div className="flex items-center gap-2">
              <Clock
                className={`w-5 h-5 ${urgent ? 'text-terracotta' : 'text-light-tertiary'}`}
                aria-hidden="true"
              />
              <span className="font-label text-label-lg text-ink">
                {t('chain.remaining')}
              </span>
            </div>
            <span
              className={`font-mono font-bold text-headline-md tabular-nums ${
                urgent ? 'text-terracotta-ink' : 'text-ink'
              }`}
            >
              {countdownText}
            </span>
          </div>

          {/* Route Stats So Far */}
          <div className="w-full grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-warm-cream border border-border-soft p-2.5 flex flex-col items-center">
              <Users className="w-4 h-4 text-soft-coral mb-0.5" aria-hidden="true" />
              <span className="font-headline text-title-lg text-ink tabular-nums">
                {link.uniqueHoldersCount}
              </span>
              <span className="font-label text-[11px] text-ink-muted">
                {link.uniqueHoldersCount === 1 ? t('chain.person') : t('chain.people')}
              </span>
            </div>
            <div className="rounded-xl bg-warm-cream border border-border-soft p-2.5 flex flex-col items-center">
              <Globe className="w-4 h-4 text-mint-lip mb-0.5" aria-hidden="true" />
              <span className="font-headline text-title-lg text-ink tabular-nums">
                {link.uniqueCountriesCount}
              </span>
              <span className="font-label text-[11px] text-ink-muted">
                {link.uniqueCountriesCount === 1 ? t('chain.country') : t('chain.countries')}
              </span>
            </div>
            <div className="rounded-xl bg-warm-cream border border-border-soft p-2.5 flex flex-col items-center">
              <MapPin className="w-4 h-4 text-yellow-lip mb-0.5" aria-hidden="true" />
              <span className="font-title text-label-lg text-ink tabular-nums mt-0.5">
                {formatDistanceKm(link.totalDistanceKm)}
              </span>
              <span className="font-label text-[11px] text-ink-muted">
                {t('chain.distance')}
              </span>
            </div>
          </div>

          {/* Mini Route Preview */}
          {passes.length > 0 && (
            <div className="w-full">
              <MiniRouteMap
                passes={passes}
                threadColor={link.threadColorId}
              />
            </div>
          )}

          {/* Claim Error Feedback (e.g. if link already moved/claimed concurrently) */}
          {claimError && (
            <div
              role="alert"
              className="w-full rounded-xl bg-terracotta-tint border border-terracotta p-3 text-left flex flex-col gap-1"
            >
              <span className="font-title text-title-sm text-terracotta-ink">
                {claimError}
              </span>
              <span className="font-body text-label-sm text-ink-muted">
                {t('claim.alreadyClaimed')}
              </span>
            </div>
          )}

          {/* Giant Tactile CTA */}
          <div className="w-full flex flex-col gap-2.5 pt-1">
            <TactileButton
              variant={urgent ? 'terracotta' : 'coral'}
              size="lg"
              fullWidth
              disabled={claiming}
              onClick={handleCatch}
            >
              <Zap className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>
                {claiming ? t('claim.catching') : t('claim.catchButton')}
              </span>
            </TactileButton>

            {!user && (
              <p className="font-label text-label-sm text-ink-muted">
                {t('claim.playAsGuest')}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2 pt-1">
              <Link
                href={`/chain/${link.shortCode}`}
                onClick={() => {
                  playTap();
                  void hapticImpact('light');
                }}
                className={`${LINK_TACTILE_BASE} ${LINK_VARIANT_CREAM} ${LINK_SIZE_SM} w-full`}
              >
                {t('claim.viewChainDetail')}
              </Link>
              <Link
                href="/"
                onClick={() => {
                  playTap();
                  void hapticImpact('light');
                }}
                className={`${LINK_TACTILE_BASE} ${LINK_VARIANT_SUBTLE} ${LINK_SIZE_SM} w-full`}
              >
                {t('claim.backToMap')}
              </Link>
            </div>
          </div>
        </section>
      </div>
    </AppShell>
  );
}

export default ClaimLinkView;
