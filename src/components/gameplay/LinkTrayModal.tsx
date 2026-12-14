'use client';

import { useEffect, useMemo, useRef, useState, type TouchEvent } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Coins,
  Compass,
  Globe,
  HelpCircle,
  Hourglass,
  Loader2,
  MapPin,
  Share2,
  Shield,
  ShieldCheck,
  Sparkles,
  Timer,
  UserPlus,
  X,
} from 'lucide-react';
import { LinkMaterialArtwork } from '@/components/gameplay/LinkMaterialArtwork';
import { SelectFriendSheet } from '@/components/gameplay/SelectFriendSheet';
import { ShareCardModal } from '@/components/share/ShareCardModal';
import { Badge } from '@/components/ui/Badge';
import { TactileButton } from '@/components/ui/TactileButton';
import { DEFAULT_LINK_SKIN_ID, getGameConfig } from '@/config/gameConfig';
import { useGame } from '@/context/GameContext';
import { useI18n } from '@/i18n';
import { playTap, playUrgentTick } from '@/lib/audio';
import { countryFlagEmoji, formatCityLabel, formatCountryLabel, formatDistanceKm } from '@/lib/geo';
import type { GameLink, PassResult, ShareMode } from '@/types/game';

interface ActiveShareDialog {
  link: GameLink;
  shareUrl: string;
  mode: ShareMode;
  passResult?: PassResult | null;
}

function getBaseOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/$/, '');
  }
  return (
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    'https://linkit.app'
  ).replace(/\/$/, '');
}

function buildChainUrl(shortCode: string): string {
  return `${getBaseOrigin()}/chain/${shortCode}`;
}

function formatCountdownHMS(expiresAt: string, nowMs: number): string {
  if (nowMs === 0) return '--:--:--';
  const remainingMs = Math.max(0, Date.parse(expiresAt) - nowMs);
  const totalSeconds = Math.floor(remainingMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds].map((n) => String(n).padStart(2, '0')).join(':');
}

function formatMMSS(secondsTotal: number, nowMs: number): string {
  if (nowMs === 0) return '--:--';
  const clamped = Math.max(0, Math.floor(secondsTotal));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatJumpNumber(km: number): string {
  if (!Number.isFinite(km) || km <= 0) return '0';
  if (km >= 100) return Math.round(km).toLocaleString('en-US');
  return String(Math.round(km * 10) / 10);
}

export function LinkTrayModal() {
  const {
    isTrayOpen,
    closeTray,
    activeTrayLinkId,
    heldLinks,
    user,
    nowMs,
    nextSpawnSeconds,
    soundEnabled,
    passToRandom,
    extendLife,
    activateBoomerang,
    triggerSpawn,
  } = useGame();
  const { t, language } = useI18n();
  const cfg = getGameConfig();

  const [selectedLinkId, setSelectedLinkId] = useState<string | null>(null);
  const [friendSheetOpen, setFriendSheetOpen] = useState(false);
  const [passResult, setPassResult] = useState<PassResult | null>(null);
  const [shareDialog, setShareDialog] = useState<ActiveShareDialog | null>(null);

  const [extending, setExtending] = useState(false);
  const [armingBoomerang, setArmingBoomerang] = useState(false);
  const [passingRandom, setPassingRandom] = useState(false);
  const [spawning, setSpawning] = useState(false);
  const [addOnsHelpOpen, setAddOnsHelpOpen] = useState(false);

  const urgentSoundPlayedForRef = useRef<Set<string>>(new Set());
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const wasTrayOpenRef = useRef(false);
  const lastActiveTrayLinkIdRef = useRef<string | null>(null);

  // Initialize selected link only when tray opens or activeTrayLinkId explicitly changes
  useEffect(() => {
    if (!isTrayOpen) {
      wasTrayOpenRef.current = false;
      lastActiveTrayLinkIdRef.current = null;
      setFriendSheetOpen(false);
      setPassResult(null);
      setShareDialog(null);
      setExtending(false);
      setArmingBoomerang(false);
      setPassingRandom(false);
      setAddOnsHelpOpen(false);
      urgentSoundPlayedForRef.current.clear();
      return;
    }

    const justOpened = !wasTrayOpenRef.current;
    const activeChanged = activeTrayLinkId !== lastActiveTrayLinkIdRef.current;
    wasTrayOpenRef.current = true;
    lastActiveTrayLinkIdRef.current = activeTrayLinkId;

    if (justOpened || activeChanged) {
      if (activeTrayLinkId && heldLinks.some((l) => l.id === activeTrayLinkId)) {
        setSelectedLinkId(activeTrayLinkId);
      } else if (heldLinks.length > 0) {
        setSelectedLinkId(heldLinks[0].id);
      } else {
        setSelectedLinkId(null);
      }
      return;
    }

    if (heldLinks.length === 0) {
      setSelectedLinkId(null);
    } else if (!selectedLinkId || !heldLinks.some((l) => l.id === selectedLinkId)) {
      setSelectedLinkId(heldLinks[0].id);
    }
  }, [isTrayOpen, activeTrayLinkId, heldLinks, selectedLinkId]);

  const currentIndex = useMemo(() => {
    if (heldLinks.length === 0) return 0;
    if (!selectedLinkId) return 0;
    const idx = heldLinks.findIndex((l) => l.id === selectedLinkId);
    return idx >= 0 ? idx : 0;
  }, [heldLinks, selectedLinkId]);

  const currentLink: GameLink | null = heldLinks[currentIndex] ?? null;

  const isUrgent = useMemo(() => {
    if (!currentLink || nowMs === 0 || currentLink.status !== 'active') {
      return false;
    }
    const remainingMs = Math.max(0, Date.parse(currentLink.expiresAt) - nowMs);
    const totalLifetimeMs = Math.max(
      1,
      (currentLink.durationHours + currentLink.bonusHours) * 3600_000,
    );
    return remainingMs / totalLifetimeMs < cfg.lowTimeThresholdRatio;
  }, [cfg.lowTimeThresholdRatio, currentLink, nowMs]);

  // Play gentle urgent tick once when entering urgent view for a specific link
  useEffect(() => {
    if (!isTrayOpen || !currentLink || !isUrgent || passResult) return;
    if (!urgentSoundPlayedForRef.current.has(currentLink.id)) {
      urgentSoundPlayedForRef.current.add(currentLink.id);
      playUrgentTick(soundEnabled);
    }
  }, [currentLink, isTrayOpen, isUrgent, passResult, soundEnabled]);

  // Escape closes tray when no nested modal is on top
  useEffect(() => {
    if (!isTrayOpen || friendSheetOpen || shareDialog) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeTray();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isTrayOpen, friendSheetOpen, shareDialog, closeTray]);

  const goToIndex = (nextIdx: number) => {
    if (heldLinks.length <= 1) return;
    const wrapped = (nextIdx + heldLinks.length) % heldLinks.length;
    playTap(soundEnabled);
    setSelectedLinkId(heldLinks[wrapped].id);
  };

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    if (heldLinks.length <= 1 || passResult) return;
    const touch = e.touches[0];
    if (touch) {
      touchStartRef.current = { x: touch.clientX, y: touch.clientY };
    }
  };

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || heldLinks.length <= 1 || passResult) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.35) {
      goToIndex(dx < 0 ? currentIndex + 1 : currentIndex - 1);
    }
  };

  const handleExtendLife = async () => {
    if (!currentLink || extending || armingBoomerang || passingRandom) return;
    setExtending(true);
    try {
      await extendLife(currentLink.id);
    } catch {
      // Toast & error sound handled in GameContext
    } finally {
      setExtending(false);
    }
  };

  const handleActivateBoomerang = async () => {
    if (!currentLink || currentLink.hasBoomerang || extending || armingBoomerang || passingRandom) {
      return;
    }
    setArmingBoomerang(true);
    try {
      await activateBoomerang(currentLink.id);
    } catch {
      // Toast & error sound handled in GameContext
    } finally {
      setArmingBoomerang(false);
    }
  };

  const handlePassToRandom = async () => {
    if (!currentLink || extending || armingBoomerang || passingRandom) return;
    setPassingRandom(true);
    try {
      const result = await passToRandom(currentLink.id);
      setPassResult(result);
    } catch {
      // Toast & error sound handled in GameContext
    } finally {
      setPassingRandom(false);
    }
  };

  const handleSpawnNow = async () => {
    if (spawning) return;
    setSpawning(true);
    try {
      const spawned = await triggerSpawn();
      if (spawned) {
        setSelectedLinkId(spawned.id);
      }
    } catch {
      // Toast handled in GameContext
    } finally {
      setSpawning(false);
    }
  };

  const resolvedSkinId =
    user?.equippedLinkSkin && user.equippedLinkSkin !== DEFAULT_LINK_SKIN_ID
      ? user.equippedLinkSkin
      : currentLink?.skinId;

  const userCoins = user?.coins ?? 0;
  const canAffordExtend = userCoins >= cfg.addons.lifeExtensionCostCoins;
  const canAffordBoomerang = userCoins >= cfg.addons.boomerangCostCoins;

  return (
    <>
      <AnimatePresence>
        {isTrayOpen && (
          <div
            className="fixed inset-0 z-40 flex items-end sm:items-center justify-center p-0 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label={
              currentLink
                ? t('tray.title', { code: currentLink.shortCode })
                : t('tray.emptyTitle')
            }
          >
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={closeTray}
              className="fixed inset-0 bg-ink/45 backdrop-blur-[2px]"
            />

            {/* Main Modal Container */}
            <motion.div
              initial={{ opacity: 0, y: 36, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 28, scale: 0.98 }}
              transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className="relative z-10 w-full max-w-md max-h-[calc(100dvh-20px)] sm:max-h-[min(calc(100dvh-32px),720px)] overflow-hidden rounded-t-[28px] sm:rounded-[28px] bg-warm-cream border border-border-soft shadow-card flex flex-col"
            >
              {/* STATE 1: CELEBRATORY PASS RESULT */}
              {passResult ? (
                <motion.div
                  key="pass-success"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-5 pb-[max(1rem,env(safe-area-inset-bottom,16px))] sm:pb-5 flex flex-col gap-3.5 sm:gap-4"
                >
                  <header className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-mint-pastel border border-mint-green px-3 py-1">
                      <Sparkles className="w-4 h-4 text-light-secondary" aria-hidden="true" />
                      <span className="font-label text-label-sm text-light-secondary">
                        #{passResult.link.shortCode}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={closeTray}
                      aria-label={t('common.close')}
                      className="w-10 h-10 rounded-full bg-surface-card border border-border-soft border-b-4 flex items-center justify-center text-ink active:translate-y-0.5 transition-transform"
                    >
                      <X className="w-5 h-5" aria-hidden="true" />
                    </button>
                  </header>

                  <div className="rounded-xl bg-surface-card border border-border-soft border-b-4 p-4 sm:p-5 text-center flex flex-col items-center gap-3 shadow-sm">
                    <motion.div
                      initial={{ scale: 0.7, rotate: -10 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: 'spring', stiffness: 320, damping: 18 }}
                      className="w-20 h-20 rounded-full bg-mint-pastel border-2 border-mint-green flex items-center justify-center shadow-sm"
                    >
                      <span className="text-4xl leading-none" aria-hidden="true">
                        {countryFlagEmoji(passResult.targetUser.countryCode)}
                      </span>
                    </motion.div>

                    <div>
                      <h2 className="font-headline text-display-lg-mobile text-ink">
                        {t('share.passSuccessTitle')}
                      </h2>
                      <p className="font-body text-body-sm text-ink-muted mt-1">
                        {t('share.passSuccessSubtitle', {
                          code: passResult.link.shortCode,
                          username: passResult.targetUser.username,
                          city: formatCityLabel(passResult.targetUser.city, language),
                        })}
                      </p>
                      <p className="font-label text-label-sm text-ink mt-1">
                        {formatCityLabel(passResult.targetUser.city, language)},{' '}
                        {formatCountryLabel(
                          passResult.targetUser.country,
                          passResult.targetUser.countryCode,
                          language,
                        )}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
                      <Badge variant="yellow" className="px-3 py-1 text-sm">
                        {t('share.rewardEarned', {
                          pts: passResult.pointsAwarded,
                          coins: passResult.coinsAwarded,
                        })}
                      </Badge>
                      <Badge variant="ocean" className="px-3 py-1 text-sm">
                        {passResult.distanceKm < 0.5
                          ? t('share.sameCityPass')
                          : t('share.distanceJump', {
                              km: formatJumpNumber(passResult.distanceKm),
                            })}
                      </Badge>
                    </div>

                    <div className="w-full rounded-md bg-surface-subtle border border-border-soft px-3 py-2 font-label text-label-sm text-ink-muted">
                      {t('tray.traveledSummary', {
                        people: `${passResult.link.uniqueHoldersCount} ${
                          passResult.link.uniqueHoldersCount === 1
                            ? t('common.person')
                            : t('common.people')
                        }`,
                        countries: `${passResult.link.uniqueCountriesCount} ${
                          passResult.link.uniqueCountriesCount === 1
                            ? t('common.country')
                            : t('common.countries')
                        }`,
                      })}{' '}
                      • {formatDistanceKm(passResult.link.totalDistanceKm)}
                    </div>
                  </div>

                  {/* 1-Click Share CTA */}
                  <TactileButton
                    type="button"
                    variant="coral"
                    size="lg"
                    fullWidth
                    onClick={() =>
                      setShareDialog({
                        link: passResult.link,
                        shareUrl: buildChainUrl(passResult.link.shortCode),
                        mode: 'pass_result',
                        passResult,
                      })
                    }
                    className="flex items-center justify-center gap-2"
                  >
                    <Share2 className="w-5 h-5" aria-hidden="true" />
                    <span>{t('chain.shareChain')}</span>
                  </TactileButton>

                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href={`/chain/${passResult.link.shortCode}`}
                      onClick={closeTray}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-surface-card text-ink border border-border-soft border-b-4 font-title text-title-sm hover:bg-surface-subtle active:translate-y-0.5 transition-all"
                    >
                      <Compass className="w-4 h-4 text-soft-coral" aria-hidden="true" />
                      <span>{t('home.viewChain')}</span>
                    </Link>

                    <TactileButton
                      type="button"
                      variant="mint"
                      size="md"
                      onClick={() => {
                        if (heldLinks.length > 0) {
                          setPassResult(null);
                          setSelectedLinkId(heldLinks[0].id);
                        } else {
                          closeTray();
                        }
                      }}
                    >
                      {heldLinks.length > 0 ? t('common.back') : t('common.close')}
                    </TactileButton>
                  </div>
                </motion.div>
              ) : !currentLink ? (
                /* STATE 2: EMPTY TRAY */
                <div className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-5 pb-[max(1rem,env(safe-area-inset-bottom,16px))] sm:pb-5 flex flex-col gap-4">
                  <header className="flex items-center justify-between">
                    <span className="font-headline text-headline-md text-ink">
                      {t('tray.emptyTitle')}
                    </span>
                    <button
                      type="button"
                      onClick={closeTray}
                      aria-label={t('common.close')}
                      className="w-10 h-10 rounded-full bg-surface-card border border-border-soft border-b-4 flex items-center justify-center text-ink active:translate-y-0.5 transition-transform"
                    >
                      <X className="w-5 h-5" aria-hidden="true" />
                    </button>
                  </header>

                  <div className="rounded-xl bg-surface-card border border-border-soft border-b-4 p-6 text-center flex flex-col items-center gap-3">
                    <div className="w-16 h-16 rounded-full bg-mint-pastel border border-mint-green flex items-center justify-center">
                      <Timer className="w-8 h-8 text-light-secondary" aria-hidden="true" />
                    </div>
                    <p className="font-body text-body-sm text-ink-muted max-w-xs">
                      {t('tray.emptyBody')}
                    </p>
                    <div className="inline-flex items-center gap-2 rounded-full bg-warm-cream border border-border-soft px-4 py-2 font-mono font-bold text-sm text-ink tabular-nums">
                      <Timer className="w-4 h-4 text-soft-coral" aria-hidden="true" />
                      <span>
                        {t('tray.spawnTimer', {
                          time: formatMMSS(nextSpawnSeconds, nowMs),
                        })}
                      </span>
                    </div>

                    {nowMs > 0 && nextSpawnSeconds === 0 && (
                      <TactileButton
                        type="button"
                        variant="coral"
                        size="lg"
                        fullWidth
                        disabled={spawning}
                        onClick={handleSpawnNow}
                      >
                        {spawning ? (
                          <Loader2 className="w-5 h-5 animate-spin mx-auto" aria-hidden="true" />
                        ) : (
                          t('tray.spawnNow')
                        )}
                      </TactileButton>
                    )}
                  </div>
                </div>
              ) : (
                /* STATE 3: ACTIVE LINK CAROUSEL CARD */
                <>
                  {/* Top Header: Back/Close, #shortCode Title, Carousel Dots & Quick Share */}
                  <header className="shrink-0 w-full flex items-center justify-between gap-2 px-3.5 pt-3 pb-1.5 sm:px-5 sm:pt-4 sm:pb-2">
                    <button
                      type="button"
                      onClick={closeTray}
                      aria-label={t('common.back')}
                      className="inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-surface-card text-ink border border-border-soft border-b-4 shadow-sm transition-transform duration-button-press ease-button-press active:translate-y-0.5 shrink-0"
                    >
                      <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                    </button>

                    <div className="flex flex-col items-center min-w-0">
                      <h1 className="font-title text-title-sm text-ink text-center truncate leading-tight">
                        {t('tray.title', { code: currentLink.shortCode })}
                      </h1>
                      {heldLinks.length > 1 && (
                        <span className="font-label text-[11px] text-ink-muted leading-tight">
                          {t('tray.selectLinkTab', {
                            index: currentIndex + 1,
                            total: heldLinks.length,
                          })}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {heldLinks.length > 1 && (
                        <div
                          className="flex items-center gap-1 bg-surface-card px-2 py-1 rounded-full border border-border-soft shadow-sm"
                          aria-label={t('tray.selectLinkTab', {
                            index: currentIndex + 1,
                            total: heldLinks.length,
                          })}
                        >
                          {heldLinks.map((item, idx) => {
                            const active = idx === currentIndex;
                            return (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => goToIndex(idx)}
                                aria-label={t('tray.selectLinkTab', {
                                  index: idx + 1,
                                  total: heldLinks.length,
                                })}
                                className={`h-2 rounded-full transition-all ${
                                  active
                                    ? isUrgent
                                      ? 'w-4 bg-terracotta'
                                      : 'w-4 bg-soft-coral'
                                    : 'w-2 bg-border-soft hover:bg-ink-muted/40'
                                }`}
                              />
                            );
                          })}
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          setShareDialog({
                            link: currentLink,
                            shareUrl: buildChainUrl(currentLink.shortCode),
                            mode: 'chain',
                          })
                        }
                        aria-label={t('chain.shareChain')}
                        className="inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-surface-card text-ink border border-border-soft border-b-4 shadow-sm transition-transform duration-button-press ease-button-press active:translate-y-0.5 hover:bg-surface-subtle shrink-0"
                      >
                        <Share2 className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                      </button>
                    </div>
                  </header>

                  {/* Scrollable Middle Body */}
                  <div className="flex-1 min-h-0 overflow-y-auto px-3.5 sm:px-5 py-1 flex flex-col gap-2 sm:gap-2.5">
                  {/* Center Jewel / Urgent Card with Prev/Next Carousel Arrows */}
                  <div className="relative">
                    {heldLinks.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() => goToIndex(currentIndex - 1)}
                          aria-label="Previous link"
                          className="absolute -left-1.5 sm:-left-2 top-1/2 -translate-y-1/2 z-20 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-surface-card border border-border-soft border-b-2 shadow-sm flex items-center justify-center text-ink hover:bg-surface-subtle active:translate-y-[calc(-50%+2px)] transition-all"
                        >
                          <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => goToIndex(currentIndex + 1)}
                          aria-label="Next link"
                          className="absolute -right-1.5 sm:-right-2 top-1/2 -translate-y-1/2 z-20 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-surface-card border border-border-soft border-b-2 shadow-sm flex items-center justify-center text-ink hover:bg-surface-subtle active:translate-y-[calc(-50%+2px)] transition-all"
                        >
                          <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                        </button>
                      </>
                    )}

                    <motion.section
                      key={currentLink.id}
                      initial={{ opacity: 0.7, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.18 }}
                      aria-label={t('tray.title', { code: currentLink.shortCode })}
                      className={`w-full rounded-xl p-3.5 sm:p-4 flex flex-col items-center text-center gap-2 sm:gap-2.5 transition-colors ${
                        isUrgent
                          ? 'bg-terracotta-tint border-2 border-terracotta border-b-4 shadow-[0_14px_34px_rgba(230,92,79,0.16)]'
                          : 'bg-surface-card border border-border-soft border-b-4 shadow-[0_14px_34px_rgba(50,48,46,0.08)]'
                      }`}
                    >
                      {/* 3D Link Material Artwork */}
                      <LinkMaterialArtwork
                        material={currentLink.material}
                        skinId={resolvedSkinId}
                        hasBoomerang={currentLink.hasBoomerang}
                        bonusHours={currentLink.bonusHours}
                        isUrgent={isUrgent}
                        size="md"
                      />

                      {/* Live Space Mono Countdown Clock + Urgent "Hurry up!" Badge */}
                      <div className="flex flex-col items-center gap-1">
                        <div
                          className={`inline-flex items-center gap-1.5 px-4 py-1 rounded-full ${
                            isUrgent
                              ? 'bg-surface-card border-2 border-terracotta shadow-[0_0_18px_rgba(230,92,79,0.28)] animate-urgent-pulse'
                              : 'bg-warm-cream border border-border-soft shadow-[inset_0_2px_4px_rgba(50,48,46,0.04)]'
                          }`}
                        >
                          <Timer
                            className={`w-4 h-4 sm:w-5 sm:h-5 shrink-0 ${
                              isUrgent ? 'text-terracotta' : 'text-soft-coral'
                            }`}
                            aria-hidden="true"
                          />
                          <span
                            className={`font-mono font-bold text-xl sm:text-[24px] leading-tight tabular-nums ${
                              isUrgent ? 'text-terracotta' : 'text-ink'
                            }`}
                          >
                            {formatCountdownHMS(currentLink.expiresAt, nowMs)}
                          </span>
                        </div>

                        {isUrgent && (
                          <motion.span
                            role="status"
                            animate={{ scale: [1, 1.04, 1] }}
                            transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
                            className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full bg-terracotta-ink text-surface-card shadow-sm"
                          >
                            <AlertTriangle
                              className="w-3 h-3 text-butter-yellow shrink-0"
                              aria-hidden="true"
                            />
                            <span className="font-label text-[11px] font-bold">
                              {t('tray.urgentBadge')}
                            </span>
                          </motion.span>
                        )}
                      </div>

                      {/* Real Metadata Pills */}
                      <div className="w-full flex flex-col items-center gap-1.5">
                        <div
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full max-w-full ${
                            isUrgent
                              ? 'bg-surface-card border border-border-soft'
                              : 'bg-surface-subtle'
                          }`}
                        >
                          <MapPin
                            className="w-3.5 h-3.5 text-light-secondary shrink-0"
                            aria-hidden="true"
                          />
                          <span className="font-body text-[12px] sm:text-body-sm text-ink leading-snug">
                            {t('tray.createdBy', {
                              username: currentLink.creatorUsername || 'player',
                              city: formatCityLabel(currentLink.creatorCity, language),
                            })}
                          </span>
                        </div>

                        <Link
                          href={`/chain/${currentLink.shortCode}`}
                          onClick={closeTray}
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full max-w-full transition-colors hover:brightness-95 ${
                            isUrgent
                              ? 'bg-surface-card border border-border-soft'
                              : 'bg-surface-subtle'
                          }`}
                        >
                          <Compass
                            className={`w-3.5 h-3.5 shrink-0 ${
                              isUrgent ? 'text-terracotta-ink' : 'text-light-primary'
                            }`}
                            aria-hidden="true"
                          />
                          <span className="font-body text-[12px] sm:text-body-sm text-ink-muted leading-snug">
                            {t('tray.traveledSummary', {
                              people: `${currentLink.uniqueHoldersCount} ${
                                currentLink.uniqueHoldersCount === 1
                                  ? t('common.person')
                                  : t('common.people')
                              }`,
                              countries: `${currentLink.uniqueCountriesCount} ${
                                currentLink.uniqueCountriesCount === 1
                                  ? t('common.country')
                                  : t('common.countries')
                              }`,
                            })}{' '}
                            • {formatDistanceKm(currentLink.totalDistanceKm)}
                          </span>
                          <ArrowRight
                            className="w-3.5 h-3.5 text-ink-muted shrink-0"
                            aria-hidden="true"
                          />
                        </Link>
                      </div>
                    </motion.section>
                  </div>

                  {/* Tactical Add-ons Section (100% dynamic from getGameConfig()) */}
                  <section aria-label={t('tray.addOns')} className="w-full flex flex-col gap-1.5">
                    <div className="flex items-center justify-between px-1">
                      <div className="inline-flex items-center gap-1.5">
                        <span className="font-label text-[11px] sm:text-label-sm text-ink-muted">
                          {t('tray.addOns')}
                        </span>
                        <button
                          type="button"
                          onClick={() => setAddOnsHelpOpen((prev) => !prev)}
                          aria-label={t('tray.addOnsHelpLabel')}
                          aria-expanded={addOnsHelpOpen}
                          className="w-5 h-5 rounded-full bg-surface-card border border-border-soft text-ink-muted hover:text-ink flex items-center justify-center transition-colors"
                        >
                          <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-yellow-tint border border-butter-yellow/70 px-2.5 py-0.5 font-label text-label-sm tabular-nums text-ink">
                        <Coins className="w-3.5 h-3.5 text-yellow-lip" aria-hidden="true" />
                        <span>
                          {userCoins} {t('common.coins')}
                        </span>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
                      {/* +2 Hours (10 coins) */}
                      <button
                        type="button"
                        onClick={handleExtendLife}
                        disabled={!canAffordExtend || extending || armingBoomerang || passingRandom}
                        title={
                          !canAffordExtend
                            ? t('tray.notEnoughCoins', {
                                cost: cfg.addons.lifeExtensionCostCoins,
                              })
                            : undefined
                        }
                        className={`inline-flex items-center gap-1 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-full border border-b-4 font-label text-[11px] sm:text-label-sm transition-transform duration-button-press ease-button-press active:translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${
                          canAffordExtend
                            ? 'bg-yellow-tint text-ink border-butter-yellow border-b-yellow-lip shadow-[0_6px_14px_rgba(255,209,102,0.22)] hover:brightness-[0.98]'
                            : 'bg-surface-subtle text-ink-muted border-border-soft opacity-65 cursor-not-allowed'
                        }`}
                      >
                        {extending ? (
                          <Loader2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 animate-spin shrink-0" aria-hidden="true" />
                        ) : (
                          <Hourglass className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
                        )}
                        <span>
                          {t('tray.extendLife', {
                            hours: cfg.addons.lifeExtensionHours,
                            cost: cfg.addons.lifeExtensionCostCoins,
                          })}
                        </span>
                      </button>

                      {/* Boomerang Shield (25 coins) */}
                      <button
                        type="button"
                        onClick={handleActivateBoomerang}
                        disabled={
                          currentLink.hasBoomerang ||
                          !canAffordBoomerang ||
                          extending ||
                          armingBoomerang ||
                          passingRandom
                        }
                        title={
                          !currentLink.hasBoomerang && !canAffordBoomerang
                            ? t('tray.notEnoughCoins', {
                                cost: cfg.addons.boomerangCostCoins,
                              })
                            : undefined
                        }
                        className={`inline-flex items-center gap-1 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-full border border-b-4 font-label text-[11px] sm:text-label-sm transition-transform duration-button-press ease-button-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${
                          currentLink.hasBoomerang
                            ? 'bg-mint-pastel text-light-secondary border-mint-green border-b-mint-lip cursor-default'
                            : canAffordBoomerang
                              ? 'bg-yellow-tint text-ink border-butter-yellow border-b-yellow-lip shadow-[0_6px_14px_rgba(255,209,102,0.22)] active:translate-y-0.5 hover:brightness-[0.98]'
                              : 'bg-surface-subtle text-ink-muted border-border-soft opacity-65 cursor-not-allowed'
                        }`}
                      >
                        {armingBoomerang ? (
                          <Loader2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 animate-spin shrink-0" aria-hidden="true" />
                        ) : currentLink.hasBoomerang ? (
                          <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
                        ) : (
                          <Shield className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
                        )}
                        <span>
                          {currentLink.hasBoomerang
                            ? t('tray.boomerangActive')
                            : t('tray.boomerang', {
                                cost: cfg.addons.boomerangCostCoins,
                              })}
                        </span>
                      </button>
                    </div>

                    {/* Subtle Add-on Status Hints & Help Explainer */}
                    {addOnsHelpOpen && (
                      <div className="rounded-lg bg-surface-card border border-border-soft px-3 py-2 flex flex-col gap-1 text-[11px] leading-snug text-ink-muted font-body">
                        <p>
                          •{' '}
                          {t('tray.addOnsExtendHelp', {
                            hours: cfg.addons.lifeExtensionHours,
                            cost: cfg.addons.lifeExtensionCostCoins,
                          })}
                        </p>
                        <p>
                          •{' '}
                          {t('tray.addOnsBoomerangHelp', {
                            cost: cfg.addons.boomerangCostCoins,
                            hours: cfg.addons.boomerangReturnHours,
                          })}
                        </p>
                      </div>
                    )}
                    {(currentLink.bonusHours > 0 || currentLink.hasBoomerang) && (
                      <div className="flex flex-col items-center gap-0.5 text-center px-2 leading-tight">
                        {currentLink.bonusHours > 0 && (
                          <p className="font-label text-[11px] text-light-tertiary leading-tight">
                            {t('tray.bonusApplied', { hours: currentLink.bonusHours })}
                          </p>
                        )}
                        {currentLink.hasBoomerang && (
                          <p className="font-label text-[11px] text-light-secondary leading-tight">
                            {t('tray.boomerangHint', {
                              hours: cfg.addons.boomerangReturnHours,
                            })}
                          </p>
                        )}
                      </div>
                    )}
                  </section>
                  </div>

                  {/* Primary 3D Action Buttons */}
                  <footer className="shrink-0 w-full flex flex-col gap-2 px-3.5 sm:px-5 pt-2 pb-[max(1rem,env(safe-area-inset-bottom,16px))] sm:pt-2.5 sm:pb-4 bg-warm-cream border-t border-border-soft/60">
                    <TactileButton
                      type="button"
                      variant="mint"
                      size="md"
                      fullWidth
                      disabled={passingRandom || extending || armingBoomerang}
                      onClick={() => setFriendSheetOpen(true)}
                      className="flex items-center justify-center gap-2 !py-2.5 sm:!py-3.5 !min-h-[46px] sm:!min-h-[52px] !text-title-sm sm:!text-title-lg !px-4"
                    >
                      <UserPlus className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" aria-hidden="true" />
                      <span>
                        {t('tray.passToFriend')} (
                        {t('tray.friendReward', { pts: cfg.points.passContactNew })})
                      </span>
                    </TactileButton>

                    <TactileButton
                      type="button"
                      variant="coral"
                      size="md"
                      fullWidth
                      disabled={passingRandom || extending || armingBoomerang}
                      onClick={handlePassToRandom}
                      className="flex items-center justify-center gap-2 !py-2.5 sm:!py-3.5 !min-h-[46px] sm:!min-h-[52px] !text-title-sm sm:!text-title-lg !px-4"
                    >
                      {passingRandom ? (
                        <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin shrink-0" aria-hidden="true" />
                      ) : (
                        <Globe className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" aria-hidden="true" />
                      )}
                      <span>
                        {t('tray.passToRandom')} (
                        {t('tray.randomReward', { pts: cfg.points.passRandomNew })})
                      </span>
                    </TactileButton>
                  </footer>
                </>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Select a Friend & Invite Sheet */}
      <SelectFriendSheet
        open={isTrayOpen && friendSheetOpen && Boolean(currentLink)}
        link={currentLink}
        onClose={() => setFriendSheetOpen(false)}
        onPassed={(result) => {
          setFriendSheetOpen(false);
          setPassResult(result);
        }}
        onOpenShare={(shareUrl, mode) => {
          if (!currentLink) return;
          setShareDialog({
            link: currentLink,
            shareUrl,
            mode,
          });
        }}
      />

      {/* 1-Click Shareable Card Modal */}
      <ShareCardModal
        open={Boolean(shareDialog)}
        onClose={() => setShareDialog(null)}
        link={shareDialog?.link ?? null}
        shareUrl={shareDialog?.shareUrl}
        mode={shareDialog?.mode ?? 'chain'}
        passResult={shareDialog?.passResult ?? null}
      />
    </>
  );
}
