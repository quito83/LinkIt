import { MATERIAL_METADATA, getGameConfig } from '@/config/gameConfig';
import { formatDistanceKm } from '@/lib/geo';
import { normalizeShortCode } from '@/lib/data/seedData';
import type { ChainDetail, GameLink, LinkStatus } from '@/types/game';

export const MAX_OG_TITLE_LENGTH = 68;
export const MAX_OG_DESCRIPTION_LENGTH = 155;

/**
 * Returns the canonical public HTTPS origin for Open Graph tags and canonical URLs.
 * Reads `NEXT_PUBLIC_SITE_URL` (or `NEXT_PUBLIC_APP_URL`) without a trailing slash,
 * defaulting to `https://linkit.app` so `og:url` and `og:image` always begin with `https://`.
 */
export function getSiteUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    'https://linkit.app';

  const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  return normalized.replace(/\/+$/, '');
}

export function truncateOgText(text: string, maxLength: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLength) {
    return clean;
  }
  if (maxLength <= 1) {
    return clean.slice(0, maxLength);
  }
  return `${clean.slice(0, maxLength - 1).trimEnd()}…`;
}

export function isLinkUrgent(
  link: Pick<GameLink, 'expiresAt' | 'durationHours' | 'bonusHours' | 'status'>,
  nowMs = Date.now(),
): boolean {
  if (link.status !== 'active') return false;
  const remainingMs = Date.parse(link.expiresAt) - nowMs;
  if (!Number.isFinite(remainingMs) || remainingMs <= 0) return false;

  const cfg = getGameConfig();
  const totalHours = Math.max(1, link.durationHours + (link.bonusHours ?? 0));
  const totalMs = totalHours * 3600_000;
  return remainingMs / totalMs < cfg.lowTimeThresholdRatio;
}

export function formatRemainingCompact(
  expiresAtIso: string,
  status: LinkStatus,
  nowMs = Date.now(),
): string {
  if (status === 'dead') {
    return 'Expired';
  }
  const remainingMs = Date.parse(expiresAtIso) - nowMs;
  if (!Number.isFinite(remainingMs) || remainingMs <= 0) {
    return 'Expired';
  }

  const totalSeconds = Math.floor(remainingMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours >= 1) {
    return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  }
  if (minutes >= 1) {
    return `${minutes}m`;
  }
  return `${seconds}s`;
}

export function buildChainCanonicalUrl(
  code: string,
  mode: 'chain' | 'claim' = 'chain',
): string {
  const cleanCode = normalizeShortCode(code) || code.trim();
  return `${getSiteUrl()}/${mode}/${encodeURIComponent(cleanCode)}`;
}

export function buildChainOgImageUrl(
  code: string,
  mode: 'chain' | 'claim' = 'chain',
): string {
  const cleanCode = normalizeShortCode(code) || code.trim();
  const base = `${getSiteUrl()}/api/og?code=${encodeURIComponent(cleanCode)}`;
  return mode === 'claim' ? `${base}&mode=claim` : base;
}

export function formatChainOgTitle(
  detail: ChainDetail | null,
  code: string,
  mode: 'chain' | 'claim' = 'chain',
  nowMs = Date.now(),
): string {
  const cleanCode = normalizeShortCode(code) || code.trim() || 'LNK';

  if (!detail) {
    const fallback =
      mode === 'claim'
        ? `Catch Link #${cleanCode} on LinkIt!`
        : `Chain #${cleanCode} | LinkIt`;
    return truncateOgText(fallback, MAX_OG_TITLE_LENGTH);
  }

  const { link } = detail;
  const materialLabel = MATERIAL_METADATA[link.material]?.label.en ?? link.material;
  const timeLeft = formatRemainingCompact(link.expiresAt, link.status, nowMs);
  const isExpired = link.status === 'dead' || timeLeft === 'Expired';
  const urgent = isLinkUrgent(link, nowMs);

  if (mode === 'claim') {
    if (isExpired) {
      return truncateOgText(
        `Link #${link.shortCode} Burned Out — LinkIt`,
        MAX_OG_TITLE_LENGTH,
      );
    }
    if (urgent) {
      return truncateOgText(
        `HURRY! Catch #${link.shortCode} (${timeLeft} left) — LinkIt`,
        MAX_OG_TITLE_LENGTH,
      );
    }
    return truncateOgText(
      `Catch #${link.shortCode} (${timeLeft} left) — LinkIt!`,
      MAX_OG_TITLE_LENGTH,
    );
  }

  if (isExpired) {
    return truncateOgText(
      `#${link.shortCode} ${materialLabel} Chain • ${link.uniqueHoldersCount} People (Ended)`,
      MAX_OG_TITLE_LENGTH,
    );
  }

  const peopleUnit = link.uniqueHoldersCount === 1 ? 'Person' : 'People';
  const countryUnit = link.uniqueCountriesCount === 1 ? 'Country' : 'Countries';
  const candidate =
    link.uniqueCountriesCount > 1
      ? `#${link.shortCode} ${materialLabel} Chain • ${link.uniqueHoldersCount} ${peopleUnit}, ${link.uniqueCountriesCount} ${countryUnit}`
      : `#${link.shortCode} ${materialLabel} Chain • ${link.uniqueHoldersCount} ${peopleUnit} (${timeLeft})`;

  return truncateOgText(candidate, MAX_OG_TITLE_LENGTH);
}

export function formatChainOgDescription(
  detail: ChainDetail | null,
  code: string,
  mode: 'chain' | 'claim' = 'chain',
  nowMs = Date.now(),
): string {
  const cleanCode = normalizeShortCode(code) || code.trim() || 'LNK';

  if (!detail) {
    return truncateOgText(
      mode === 'claim'
        ? `Someone passed you Link #${cleanCode} on LinkIt! Open to catch the spark or start a global chain before time runs out.`
        : `Global hot potato game. Pass glowing Links to friends or random players worldwide before the timer hits zero!`,
      MAX_OG_DESCRIPTION_LENGTH,
    );
  }

  const { link, currentHolder } = detail;
  const materialLabel = MATERIAL_METADATA[link.material]?.label.en ?? link.material;
  const holderHandle = currentHolder?.username
    ? `@${currentHolder.username}`
    : link.currentHolderUsername
      ? `@${link.currentHolderUsername}`
      : 'a LinkIt player';
  const holderCity = currentHolder?.city || link.currentHolderCity || 'the map';
  const holderCountryCode = currentHolder?.countryCode || link.currentHolderCountryCode || '';
  const locationLabel =
    holderCountryCode && holderCountryCode !== 'XX'
      ? `${holderCity}, ${holderCountryCode}`
      : holderCity;

  const peopleText =
    link.uniqueHoldersCount === 1
      ? '1 person'
      : `${link.uniqueHoldersCount} people`;
  const countriesText =
    link.uniqueCountriesCount === 1
      ? '1 country'
      : `${link.uniqueCountriesCount} countries`;
  const distanceText =
    link.totalDistanceKm > 0 ? `, ${formatDistanceKm(link.totalDistanceKm)}` : '';
  const timeLeft = formatRemainingCompact(link.expiresAt, link.status, nowMs);
  const isExpired = link.status === 'dead' || timeLeft === 'Expired';
  const urgent = isLinkUrgent(link, nowMs);

  if (mode === 'claim') {
    if (isExpired) {
      return truncateOgText(
        `Link #${link.shortCode} ran out of time after ${peopleText} across ${countriesText}${distanceText}. Open LinkIt to join active chains!`,
        MAX_OG_DESCRIPTION_LENGTH,
      );
    }
    if (urgent) {
      return truncateOgText(
        `Hurry! ${holderHandle} (${locationLabel}) passed you #${link.shortCode} with only ${timeLeft} left. ${peopleText}${distanceText} — catch it now!`,
        MAX_OG_DESCRIPTION_LENGTH,
      );
    }
    return truncateOgText(
      `${holderHandle} (${locationLabel}) passed you #${link.shortCode}! ${timeLeft} left before it dies. ${peopleText}, ${countriesText}${distanceText} — catch it!`,
      MAX_OG_DESCRIPTION_LENGTH,
    );
  }

  if (isExpired) {
    return truncateOgText(
      `${materialLabel} chain #${link.shortCode} reached ${peopleText} across ${countriesText}${distanceText} before expiring. View the route on LinkIt!`,
      MAX_OG_DESCRIPTION_LENGTH,
    );
  }

  return truncateOgText(
    `Held by ${holderHandle} in ${locationLabel}. ${peopleText}, ${countriesText}${distanceText}, ${timeLeft} left. Pass the link before it dies!`,
    MAX_OG_DESCRIPTION_LENGTH,
  );
}

export function buildChainOgAlt(
  detail: ChainDetail | null,
  code: string,
  mode: 'chain' | 'claim' = 'chain',
): string {
  const cleanCode = normalizeShortCode(code) || code.trim();
  if (!detail) {
    return `LinkIt — ${mode === 'claim' ? `Catch link #${cleanCode}` : `Chain #${cleanCode}`}`;
  }
  const { link } = detail;
  const materialLabel = MATERIAL_METADATA[link.material]?.label.en ?? link.material;
  const countryWord = link.uniqueCountriesCount === 1 ? 'country' : 'countries';
  const playerWord = link.uniqueHoldersCount === 1 ? 'player' : 'players';
  return `LinkIt ${materialLabel} chain #${link.shortCode} across ${link.uniqueCountriesCount} ${countryWord} and ${link.uniqueHoldersCount} ${playerWord}`;
}
