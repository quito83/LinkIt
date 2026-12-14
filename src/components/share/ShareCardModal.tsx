'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Loader2,
  MapPin,
  MessageCircle,
  Share2,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { TactileButton } from '@/components/ui/TactileButton';
import { Badge } from '@/components/ui/Badge';
import { getGameConfig, MATERIAL_METADATA } from '@/config/gameConfig';
import { useGame } from '@/context/GameContext';
import { useI18n } from '@/i18n';
import { playSuccess, playTap } from '@/lib/audio';
import { countryFlagEmoji, formatCityLabel, formatDistanceKm } from '@/lib/geo';
import {
  canShareFiles,
  canUseNativeShare,
  copyToClipboard,
  hapticNotification,
  nativeShare,
} from '@/lib/native';
import {
  generateShareCardImage,
  type GeneratedShareCard,
} from '@/lib/shareCardImage';
import type { GameLink, PassResult, ShareMode } from '@/types/game';

export interface ShareCardModalProps {
  open: boolean;
  onClose: () => void;
  link: GameLink | null;
  shareUrl?: string;
  mode?: ShareMode;
  passResult?: PassResult | null;
}

const TRACKING_PARAM_PREFIXES = ['utm_', 'fbclid', 'gclid', 'mc_cid', 'mc_eid', 'ref'];

function resolveSiteBaseUrl(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/$/, '');
  }
  const envUrl =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    'https://linkit.app';
  return envUrl.replace(/\/$/, '');
}

function sanitizeCanonicalUrl(rawUrl: string | undefined, fallbackPath: string): string {
  const base = resolveSiteBaseUrl();
  const input = (rawUrl || fallbackPath).trim();

  try {
    const parsed = input.startsWith('http://') || input.startsWith('https://')
      ? new URL(input)
      : new URL(input.startsWith('/') ? `${base}${input}` : `${base}/${input}`);

    for (const key of Array.from(parsed.searchParams.keys())) {
      const lower = key.toLowerCase();
      if (TRACKING_PARAM_PREFIXES.some((prefix) => lower.startsWith(prefix))) {
        parsed.searchParams.delete(key);
      }
    }

    return parsed.toString();
  } catch {
    return `${base}${fallbackPath}`;
  }
}

function formatRemainingHMS(expiresAt: string, nowMs: number): string {
  if (nowMs === 0) return '--:--:--';
  const remainingMs = Math.max(0, Date.parse(expiresAt) - nowMs);
  const totalSec = Math.floor(remainingMs / 1000);
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return [hours, minutes, seconds].map((n) => String(n).padStart(2, '0')).join(':');
}

function formatJumpNumber(km: number): string {
  if (!Number.isFinite(km) || km <= 0) return '0';
  if (km >= 100) return Math.round(km).toLocaleString('en-US');
  return String(Math.round(km * 10) / 10);
}

export function ShareCardModal({
  open,
  onClose,
  link,
  shareUrl,
  mode = 'chain',
  passResult = null,
}: ShareCardModalProps) {
  const { nowMs, soundEnabled, hapticsEnabled } = useGame();
  const { language, t } = useI18n();
  const cfg = getGameConfig();

  const [copiedCard, setCopiedCard] = useState(false);
  const [copiedUrlOnly, setCopiedUrlOnly] = useState(false);
  const [downloadedImage, setDownloadedImage] = useState(false);
  const [supportsNativeShare, setSupportsNativeShare] = useState(false);
  const [cardImage, setCardImage] = useState<GeneratedShareCard | null>(null);
  const [renderingImage, setRenderingImage] = useState(false);

  const cardTimerRef = useRef<number | null>(null);
  const urlTimerRef = useRef<number | null>(null);
  const downloadTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    void canUseNativeShare().then((supported) => {
      if (active) setSupportsNativeShare(supported);
    });
    return () => {
      active = false;
    };
  }, [open]);

  useEffect(() => {
    if (!open) {
      setCopiedCard(false);
      setCopiedUrlOnly(false);
      setDownloadedImage(false);
      setCardImage(null);
    }
  }, [open]);

  useEffect(() => {
    return () => {
      if (cardTimerRef.current !== null) window.clearTimeout(cardTimerRef.current);
      if (urlTimerRef.current !== null) window.clearTimeout(urlTimerRef.current);
      if (downloadTimerRef.current !== null) window.clearTimeout(downloadTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const canonicalUrl = useMemo(() => {
    if (!link) return '';
    const fallbackPath =
      mode === 'invite' ? `/claim/${link.shortCode}` : `/chain/${link.shortCode}`;
    return sanitizeCanonicalUrl(shareUrl, fallbackPath);
  }, [link, mode, shareUrl]);

  const resolvedLink = link;

  const materialMeta = resolvedLink
    ? (MATERIAL_METADATA[resolvedLink.material] ?? MATERIAL_METADATA.wood)
    : MATERIAL_METADATA.wood;
  const materialName = resolvedLink ? t(`materials.${resolvedLink.material}`) : '';

  const remainingMs =
    resolvedLink && nowMs > 0
      ? Math.max(0, Date.parse(resolvedLink.expiresAt) - nowMs)
      : null;
  const isAlive =
    Boolean(resolvedLink) &&
    resolvedLink?.status === 'active' &&
    (remainingMs === null || remainingMs > 0);
  const totalLifeMs = resolvedLink
    ? Math.max(1, (resolvedLink.durationHours + resolvedLink.bonusHours) * 3600_000)
    : 1;
  const isUrgent =
    isAlive &&
    remainingMs !== null &&
    remainingMs / totalLifeMs < cfg.lowTimeThresholdRatio;

  const formattedTime =
    resolvedLink && isAlive
      ? formatRemainingHMS(resolvedLink.expiresAt, nowMs)
      : t('chain.expired');

  const hopBlockCount = resolvedLink
    ? Math.min(Math.max(1, resolvedLink.uniqueHoldersCount), 8)
    : 1;
  const extraHops = resolvedLink ? Math.max(0, resolvedLink.uniqueHoldersCount - 8) : 0;

  const wordleTrailEmojis = useMemo(() => {
    if (!resolvedLink) return '';
    const trail = Array.from({ length: hopBlockCount }, (_, idx) => {
      if (idx === hopBlockCount - 1) {
        return isAlive ? '🔥' : '💥';
      }
      return idx % 2 === 0 ? '🟩' : '🟨';
    }).join('');
    return extraHops > 0 ? `${trail} +${extraHops}` : trail;
  }, [extraHops, hopBlockCount, isAlive, resolvedLink]);

  const cardText = resolvedLink
    ? isAlive
      ? `${wordleTrailEmojis}\n${t('share.cardStats', {
          code: resolvedLink.shortCode,
          material: materialName,
          time: formattedTime,
          countries: resolvedLink.uniqueCountriesCount,
          people: resolvedLink.uniqueHoldersCount,
          url: canonicalUrl,
        })}`
      : `${wordleTrailEmojis}\n${t('common.appName')} • #${resolvedLink.shortCode} (${materialName})\n${t('chain.dead')} • 🌍 ${resolvedLink.uniqueCountriesCount} ${t('common.countries')} • 👥 ${resolvedLink.uniqueHoldersCount} ${t('common.people')}\n${canonicalUrl}`
    : '';

  const xShareText = resolvedLink
    ? isAlive
      ? `${wordleTrailEmojis} ${t('common.appName')} • #${resolvedLink.shortCode} (${materialName}) — ⏱️ ${formattedTime} • 🌍 ${resolvedLink.uniqueCountriesCount} ${t('common.countries')} • 👥 ${resolvedLink.uniqueHoldersCount} ${t('common.people')}`
      : `${wordleTrailEmojis} ${t('common.appName')} • #${resolvedLink.shortCode} (${materialName}) — 🌍 ${resolvedLink.uniqueCountriesCount} ${t('common.countries')} • 👥 ${resolvedLink.uniqueHoldersCount} ${t('common.people')}`
    : '';

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(cardText)}`;
  const xHref = `https://twitter.com/intent/tweet?text=${encodeURIComponent(xShareText)}&url=${encodeURIComponent(canonicalUrl)}`;

  const heading = !resolvedLink
    ? ''
    : mode === 'pass_result'
      ? t('share.passSuccessTitle')
      : mode === 'invite'
        ? t('share.inviteHeading', { code: resolvedLink.shortCode })
        : t('share.chainHeading', { code: resolvedLink.shortCode });

  const subheading = !resolvedLink
    ? ''
    : mode === 'pass_result' && passResult
      ? t('share.passSuccessSubtitle', {
          code: resolvedLink.shortCode,
          username: passResult.targetUser.username,
          city: formatCityLabel(passResult.targetUser.city, language),
        })
      : mode === 'invite'
        ? t('share.inviteSubheading')
        : t('share.chainSubheading');

  // Generate crisp Wordle-style map PNG when modal opens
  useEffect(() => {
    if (!open || !resolvedLink) return;
    let active = true;
    setRenderingImage(true);
    void generateShareCardImage({
      link: resolvedLink,
      language,
      canonicalUrl,
      formattedTime,
      isAlive,
      isUrgent,
      materialLabel: materialMeta.label[language] ?? materialName,
    })
      .then((generated) => {
        if (active) setCardImage(generated);
      })
      .finally(() => {
        if (active) setRenderingImage(false);
      });
    return () => {
      active = false;
    };
    // Only re-render when modal opens, link changes, or language changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, resolvedLink?.id, resolvedLink?.uniqueHoldersCount, language, canonicalUrl]);

  const handleCopyCard = async () => {
    const ok = await copyToClipboard(cardText);
    if (ok) {
      playSuccess(soundEnabled);
      void hapticNotification('success', hapticsEnabled);
      setCopiedCard(true);
      if (cardTimerRef.current !== null) window.clearTimeout(cardTimerRef.current);
      cardTimerRef.current = window.setTimeout(() => {
        setCopiedCard(false);
      }, 2000);
    }
  };

  const handleCopyRawUrl = async () => {
    const ok = await copyToClipboard(canonicalUrl);
    if (ok) {
      playTap(soundEnabled);
      void hapticNotification('success', hapticsEnabled);
      setCopiedUrlOnly(true);
      if (urlTimerRef.current !== null) window.clearTimeout(urlTimerRef.current);
      urlTimerRef.current = window.setTimeout(() => {
        setCopiedUrlOnly(false);
      }, 2000);
    }
  };

  const handleNativeShare = async () => {
    if (!resolvedLink) return;
    playTap(soundEnabled);
    const filesToShare =
      cardImage && canShareFiles([cardImage.file]) ? [cardImage.file] : undefined;
    await nativeShare({
      title: `${t('common.appName')} #${resolvedLink.shortCode}`,
      text: `${xShareText}\n${canonicalUrl}`,
      url: canonicalUrl,
      dialogTitle: heading,
      files: filesToShare,
    });
  };

  const handleDownloadImage = () => {
    if (!cardImage || !resolvedLink) return;
    playSuccess(soundEnabled);
    void hapticNotification('success', hapticsEnabled);
    const a = document.createElement('a');
    a.href = cardImage.dataUrl;
    a.download = `linkit-${resolvedLink.shortCode.toLowerCase()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setDownloadedImage(true);
    if (downloadTimerRef.current !== null) window.clearTimeout(downloadTimerRef.current);
    downloadTimerRef.current = window.setTimeout(() => {
      setDownloadedImage(false);
    }, 2000);
  };

  return (
    <AnimatePresence>
      {open && resolvedLink && (
        <div
          className="fixed inset-0 z-[55] flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-card-title"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-ink/50 backdrop-blur-[2px]"
          />

          {/* Modal Card */}
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
            className="relative z-10 w-full max-w-md max-h-[calc(100dvh-20px)] sm:max-h-[min(calc(100dvh-32px),720px)] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] bg-warm-cream border border-border-soft shadow-card p-4 sm:p-5 pb-[max(1rem,env(safe-area-inset-bottom,16px))] flex flex-col gap-3.5"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-full bg-coral-tint border border-soft-coral/40 flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5 text-light-primary" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2
                    id="share-card-title"
                    className="font-headline text-headline-md text-ink leading-tight"
                  >
                    {heading}
                  </h2>
                  <p className="font-body text-body-sm text-ink-muted mt-0.5">
                    {subheading}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label={t('common.close')}
                className="w-10 h-10 rounded-full bg-surface-card border border-border-soft border-b-2 flex items-center justify-center text-ink hover:bg-surface-subtle active:translate-y-0.5 transition-all shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {/* Pass Result Reward Highlights */}
            {mode === 'pass_result' && passResult && (
              <div className="rounded-xl bg-mint-pastel border border-mint-green/60 p-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xl leading-none" aria-hidden="true">
                    {countryFlagEmoji(passResult.targetUser.countryCode)}
                  </span>
                  <div className="min-w-0">
                    <div className="font-title text-title-sm text-ink truncate">
                      @{passResult.targetUser.username} •{' '}
                      {formatCityLabel(passResult.targetUser.city, language)}
                    </div>
                    <div className="font-label text-label-sm text-light-secondary">
                      {passResult.distanceKm < 0.5
                        ? t('share.sameCityPass')
                        : t('share.distanceJump', {
                            km: formatJumpNumber(passResult.distanceKm),
                          })}
                    </div>
                  </div>
                </div>

                <Badge variant="yellow" className="shrink-0">
                  {t('share.rewardEarned', {
                    pts: passResult.pointsAwarded,
                    coins: passResult.coinsAwarded,
                  })}
                </Badge>
              </div>
            )}

            {/* Generated Map PNG Preview (Wordle-style social card) */}
            {cardImage ? (
              <div className="shrink-0 rounded-xl overflow-hidden border-2 border-border-soft border-b-4 bg-surface-card shadow-sm">
                <img
                  src={cardImage.dataUrl}
                  alt={`${t('common.appName')} #${resolvedLink.shortCode}`}
                  className="w-full h-auto block"
                />
              </div>
            ) : renderingImage ? (
              <div className="shrink-0 rounded-xl border-2 border-border-soft bg-surface-card aspect-[4/3] flex flex-col items-center justify-center gap-2 text-ink-muted">
                <Loader2 className="w-6 h-6 animate-spin text-soft-coral" aria-hidden="true" />
                <span className="font-label text-label-sm">
                  {t('share.generatingImage')}
                </span>
              </div>
            ) : null}

            {/* Wordle-Style Compact Shareable Visual Card */}
            <section
              aria-label="Shareable summary card"
              className={`rounded-xl bg-surface-card border-2 border-b-4 p-4 shadow-sm flex flex-col gap-3 ${
                isUrgent
                  ? 'border-terracotta bg-terracotta-tint/45'
                  : 'border-border-soft'
              }`}
            >
              {/* Card Top Identity Row */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-headline text-xl text-ink tracking-tight">
                    {t('common.appName')}
                  </span>
                  <span className="font-mono text-mono-sm bg-surface-subtle text-ink px-2 py-0.5 rounded-full border border-border-soft">
                    #{resolvedLink.shortCode}
                  </span>
                </div>

                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-label text-label-sm border border-border-soft/80 ${materialMeta.badgeBgClass} ${materialMeta.badgeTextClass}`}
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: materialMeta.accentHex }}
                    aria-hidden="true"
                  />
                  {materialMeta.label[language] ?? materialName}
                </span>
              </div>

              {/* Wordle-like Visual Chain Trail Blocks (strictly proportional to real uniqueHoldersCount) */}
              <div className="flex items-center gap-1.5 flex-wrap" aria-hidden="true">
                {Array.from({ length: hopBlockCount }).map((_, idx) => {
                  const isLatest = idx === hopBlockCount - 1;
                  const blockBg = isLatest
                    ? isUrgent
                      ? 'bg-terracotta text-surface-card border-terracotta-ink'
                      : 'bg-soft-coral text-ink border-coral-lip'
                    : idx % 2 === 0
                      ? 'bg-mint-green/85 text-ink border-mint-lip'
                      : 'bg-butter-yellow/90 text-ink border-yellow-lip';
                  return (
                    <span
                      key={idx}
                      className={`inline-flex items-center justify-center w-7 h-7 rounded-sm border-b-2 font-mono text-[11px] font-bold ${blockBg}`}
                    >
                      {isLatest ? '🔥' : '🔗'}
                    </span>
                  );
                })}
                {extraHops > 0 && (
                  <span className="inline-flex items-center px-2 h-7 rounded-sm bg-surface-subtle border border-border-soft font-mono text-[11px] font-bold text-ink-muted">
                    +{extraHops}
                  </span>
                )}
              </div>

              {/* Real Telemetry Grid */}
              <div className="grid grid-cols-2 gap-2 text-left">
                <div
                  className={`rounded-md px-3 py-2 border flex items-center gap-2 ${
                    isUrgent
                      ? 'bg-terracotta-tint border-terracotta/60'
                      : 'bg-warm-cream border-border-soft'
                  }`}
                >
                  <Clock
                    className={`w-4 h-4 shrink-0 ${
                      isUrgent ? 'text-terracotta' : 'text-soft-coral'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <div className="font-label text-[11px] text-ink-muted leading-tight">
                      {t('chain.remaining')}
                    </div>
                    <div
                      className={`font-mono font-bold text-sm tabular-nums ${
                        isUrgent ? 'text-terracotta-ink' : 'text-ink'
                      }`}
                    >
                      {isAlive ? formattedTime : t('chain.dead')}
                    </div>
                  </div>
                </div>

                <div className="rounded-md px-3 py-2 bg-warm-cream border border-border-soft flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-light-secondary shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="font-label text-[11px] text-ink-muted leading-tight">
                      {t('chain.distance')}
                    </div>
                    <div className="font-mono font-bold text-sm text-ink tabular-nums truncate">
                      {formatDistanceKm(resolvedLink.totalDistanceKm)}
                    </div>
                  </div>
                </div>

                <div className="rounded-md px-3 py-2 bg-warm-cream border border-border-soft flex items-center gap-2">
                  <Users className="w-4 h-4 text-soft-coral shrink-0" aria-hidden="true" />
                  <div className="font-label text-label-sm text-ink truncate">
                    <span className="font-mono font-bold tabular-nums">
                      {resolvedLink.uniqueHoldersCount}
                    </span>{' '}
                    {t('common.people')}
                  </div>
                </div>

                <div className="rounded-md px-3 py-2 bg-warm-cream border border-border-soft flex items-center gap-2">
                  <Globe className="w-4 h-4 text-mint-lip shrink-0" aria-hidden="true" />
                  <div className="font-label text-label-sm text-ink truncate">
                    <span className="font-mono font-bold tabular-nums">
                      {resolvedLink.uniqueCountriesCount}
                    </span>{' '}
                    {t('common.countries')}
                  </div>
                </div>
              </div>

              {/* Clean Canonical Share URL Pill */}
              <div className="flex items-center justify-between gap-2 rounded-md bg-surface-subtle border border-border-soft px-3 py-2">
                <span className="font-mono text-xs text-ink-muted truncate select-all">
                  {canonicalUrl}
                </span>
                <button
                  type="button"
                  onClick={handleCopyRawUrl}
                  aria-label={`${t('share.copyLink')}: ${canonicalUrl}`}
                  className="inline-flex items-center gap-1 rounded-sm bg-surface-card border border-border-soft px-2 py-1 text-xs font-label text-ink hover:bg-warm-cream active:translate-y-0.5 transition-all shrink-0"
                >
                  {copiedUrlOnly ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-light-secondary" aria-hidden="true" />
                      <span className="text-light-secondary">{t('share.copied')}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
            </section>

            {/* Primary Actions: Copy Text + Download Map Image */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" aria-live="polite">
              <TactileButton
                type="button"
                variant={copiedCard ? 'mint' : 'coral'}
                size="md"
                fullWidth
                sound={false}
                onClick={handleCopyCard}
                className="flex items-center justify-center gap-2"
              >
                {copiedCard ? (
                  <>
                    <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{t('share.copied')}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{t('share.copyLink')}</span>
                  </>
                )}
              </TactileButton>

              <TactileButton
                type="button"
                variant={downloadedImage ? 'mint' : 'yellow'}
                size="md"
                fullWidth
                sound={false}
                disabled={!cardImage}
                onClick={handleDownloadImage}
                className="flex items-center justify-center gap-2"
              >
                {downloadedImage ? (
                  <>
                    <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{t('share.imageDownloaded')}</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{t('share.downloadImage')}</span>
                  </>
                )}
              </TactileButton>
            </div>

            {/* Direct Platform Shortcuts: Native Share + WhatsApp + X */}
            <div
              className={`shrink-0 grid gap-2 ${
                supportsNativeShare ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2'
              }`}
            >
              {supportsNativeShare && (
                <TactileButton
                  type="button"
                  variant="cream"
                  size="md"
                  onClick={handleNativeShare}
                  className="col-span-2 sm:col-span-1 flex items-center justify-center gap-1.5"
                >
                  <Share2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {cardImage && canShareFiles([cardImage.file])
                      ? t('share.shareImage')
                      : t('share.shareNative')}
                  </span>
                </TactileButton>
              )}

              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-mint-green text-ink border-b-4 border-mint-lip font-title text-title-sm shadow-sm hover:brightness-105 active:translate-y-0.5 active:border-b-2 transition-all duration-button-press ease-button-press"
              >
                <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t('share.shareWhatsapp')}</span>
              </a>

              <a
                href={xHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-surface-card text-ink border border-border-soft border-b-4 font-title text-title-sm shadow-sm hover:bg-surface-subtle active:translate-y-0.5 active:border-b-2 transition-all duration-button-press ease-button-press"
              >
                <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t('share.shareX')}</span>
              </a>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
