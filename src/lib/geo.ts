import type { Language } from '@/types/game';

const EARTH_RADIUS_KM = 6371;

export interface ApproxLocation {
  city: string;
  country: string;
  countryCode: string;
  lat: number;
  lng: number;
}

const COUNTRY_NAME_FALLBACKS: Record<string, { en: string; es: string }> = {
  AR: { en: 'Argentina', es: 'Argentina' },
  BR: { en: 'Brazil', es: 'Brasil' },
  CL: { en: 'Chile', es: 'Chile' },
  CO: { en: 'Colombia', es: 'Colombia' },
  DE: { en: 'Germany', es: 'Alemania' },
  EG: { en: 'Egypt', es: 'Egipto' },
  ES: { en: 'Spain', es: 'España' },
  FR: { en: 'France', es: 'Francia' },
  GB: { en: 'United Kingdom', es: 'Reino Unido' },
  GR: { en: 'Greece', es: 'Grecia' },
  IT: { en: 'Italy', es: 'Italia' },
  JP: { en: 'Japan', es: 'Japón' },
  MX: { en: 'Mexico', es: 'México' },
  NG: { en: 'Nigeria', es: 'Nigeria' },
  PE: { en: 'Peru', es: 'Perú' },
  PT: { en: 'Portugal', es: 'Portugal' },
  US: { en: 'United States', es: 'Estados Unidos' },
  UY: { en: 'Uruguay', es: 'Uruguay' },
};

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Computes great-circle distance in kilometers between two coordinates.
 * Mirrors PostgreSQL `public.haversine_km`.
 */
export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  if (
    !Number.isFinite(lat1) ||
    !Number.isFinite(lng1) ||
    !Number.isFinite(lat2) ||
    !Number.isFinite(lng2)
  ) {
    return 0;
  }

  if (lat1 === lat2 && lng1 === lng2) {
    return 0;
  }

  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const rLat1 = toRadians(lat1);
  const rLat2 = toRadians(lat2);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(rLat1) * Math.cos(rLat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);

  const clamped = Math.min(1, Math.max(0, a));
  const c = 2 * Math.asin(Math.sqrt(clamped));
  return EARTH_RADIUS_KM * c;
}

export function normalizeCountryCode(countryCode: string | null | undefined): string {
  const clean = (countryCode || '').trim().toUpperCase();
  if (clean === 'UK') return 'GB';
  return clean;
}

/**
 * Converts a 2-letter ISO country code (e.g. "US", "AR") into a flag emoji.
 * Returns a globe emoji when code is missing or "XX".
 */
export function countryFlagEmoji(countryCode: string | null | undefined): string {
  const code = normalizeCountryCode(countryCode);
  if (!/^[A-Z]{2}$/.test(code) || code === 'XX') {
    return '🌍';
  }
  const OFFSET = 0x1f1e6 - 65; // 'A'.charCodeAt(0) === 65
  const first = code.charCodeAt(0) + OFFSET;
  const second = code.charCodeAt(1) + OFFSET;
  return String.fromCodePoint(first, second);
}

/**
 * Returns a localized human-readable country name for an ISO-3166 alpha-2 code.
 */
export function countryName(
  countryCode: string | null | undefined,
  language: Language = 'en',
): string {
  const code = normalizeCountryCode(countryCode);
  if (!code || code === 'XX') {
    return language === 'es' ? 'Mundial' : 'Global';
  }

  const fallback = COUNTRY_NAME_FALLBACKS[code];
  if (fallback) {
    return fallback[language];
  }

  if (typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function') {
    try {
      const display = new Intl.DisplayNames([language === 'es' ? 'es' : 'en'], {
        type: 'region',
      });
      const resolved = display.of(code);
      if (resolved) {
        return resolved;
      }
    } catch {
      // Fallback below
    }
  }

  return code;
}

export function isUnknownLocationValue(value?: string | null): boolean {
  const normalized = (value || '').trim().toLowerCase();
  return !normalized || normalized === 'unknown' || normalized === 'earth' || normalized === 'xx';
}

export function formatCityLabel(
  city: string | null | undefined,
  language: Language = 'en',
): string {
  if (isUnknownLocationValue(city)) {
    return language === 'es' ? 'Sin ubicación' : 'Unknown location';
  }
  return city!.trim();
}

export function formatCountryLabel(
  country: string | null | undefined,
  countryCode: string | null | undefined,
  language: Language = 'en',
): string {
  const code = normalizeCountryCode(countryCode);
  if (/^[A-Z]{2}$/.test(code) && code !== 'XX') {
    return countryName(code, language);
  }
  if (!isUnknownLocationValue(country)) {
    return country!.trim();
  }
  return language === 'es' ? 'Sin ubicación' : 'Unknown';
}

export function formatDisplayName(
  displayName: string | null | undefined,
  language: Language = 'en',
): string {
  const trimmed = (displayName || '').trim();
  if (!trimmed) {
    return language === 'es' ? 'Viajero' : 'Traveler';
  }
  if (trimmed.toLowerCase() === 'traveler') {
    return language === 'es' ? 'Viajero' : 'Traveler';
  }
  if (trimmed.toLowerCase() === 'viajero') {
    return language === 'es' ? 'Viajero' : 'Traveler';
  }
  return trimmed;
}

export function formatDistanceKm(km: number): string {
  if (!Number.isFinite(km) || km <= 0) return '0 km';
  if (km >= 1000) {
    return `${Math.round(km).toLocaleString('en-US')} km`;
  }
  return `${Math.round(km * 10) / 10} km`;
}

const GEO_CACHE_KEY = 'linkit_approx_loc_v1';

async function fetchJsonWithTimeout<T>(url: string, timeoutMs: number): Promise<T | null> {
  if (typeof fetch !== 'function') {
    return null;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
      },
    });
    if (!response.ok) {
      return null;
    }
    return (await response.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function parseApproxLocationPayload(data: {
  city?: unknown;
  country?: unknown;
  country_name?: unknown;
  country_code?: unknown;
  latitude?: unknown;
  longitude?: unknown;
  error?: unknown;
} | null): ApproxLocation | null {
  if (!data || data.error) {
    return null;
  }

  const lat = Number(data.latitude);
  const lng = Number(data.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) {
    return null;
  }

  const city =
    typeof data.city === 'string' && data.city.trim() ? data.city.trim() : 'Unknown';
  const rawCode =
    typeof data.country_code === 'string' ? normalizeCountryCode(data.country_code) : 'XX';
  const countryCode = /^[A-Z]{2}$/.test(rawCode) ? rawCode : 'XX';
  const rawCountryName =
    typeof data.country_name === 'string' && data.country_name.trim()
      ? data.country_name.trim()
      : typeof data.country === 'string' && data.country.trim()
        ? data.country.trim()
        : '';
  const country = rawCountryName || countryName(countryCode, 'en');

  return {
    city,
    country,
    countryCode,
    lat,
    lng,
  };
}

/**
 * Best-effort IP geolocation via ipapi.co with geojs.io fallback and sessionStorage cache.
 * Never throws and never blocks initial rendering.
 */
export async function detectApproxLocation(
  timeoutMs = 2500,
): Promise<ApproxLocation | null> {
  if (typeof window !== 'undefined') {
    try {
      const cachedRaw = window.sessionStorage.getItem(GEO_CACHE_KEY);
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw) as ApproxLocation;
        if (parsed && Number.isFinite(parsed.lat) && Number.isFinite(parsed.lng)) {
          return parsed;
        }
      }
    } catch {
      // Ignore storage access errors
    }
  }

  const primary = parseApproxLocationPayload(
    await fetchJsonWithTimeout<Record<string, unknown>>('https://ipapi.co/json/', timeoutMs),
  );
  const resolved =
    primary ??
    parseApproxLocationPayload(
      await fetchJsonWithTimeout<Record<string, unknown>>(
        'https://get.geojs.io/v1/ip/geo.json',
        timeoutMs,
      ),
    );

  if (resolved && typeof window !== 'undefined') {
    try {
      window.sessionStorage.setItem(GEO_CACHE_KEY, JSON.stringify(resolved));
    } catch {
      // Ignore storage access errors
    }
  }

  return resolved;
}
