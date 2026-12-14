'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { geoGraticule10, geoNaturalEarth1, geoPath } from 'd3-geo';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Clock,
  HelpCircle,
  LocateFixed,
  Minus,
  Plus,
  Send,
  X,
} from 'lucide-react';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import worldAtlas from 'world-atlas/countries-110m.json';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { TactileButton } from '@/components/ui/TactileButton';
import { DEFAULT_THREAD_COLOR_ID, getGameConfig, MATERIAL_METADATA } from '@/config/gameConfig';
import { useGame } from '@/context/GameContext';
import { useI18n } from '@/i18n';
import { playTap } from '@/lib/audio';
import {
  getCountryFeatureKey,
  resolveHighlightedCountryFeatureIds,
} from '@/lib/countryIso';
import { countryFlagEmoji, formatDistanceKm, isUnknownLocationValue } from '@/lib/geo';
import { hapticImpact } from '@/lib/native';
import type { GameLink, LinkPass } from '@/types/game';

const BASE_W = 1000;
const BASE_H = 540;
const MIN_SCALE = 0.42;
const MAX_SCALE = 5.5;

const topology = worldAtlas as unknown as Topology<{
  countries: GeometryCollection<{ name?: string }>;
}>;

const rawCountries = feature(topology, topology.objects.countries);
const filteredFeatures = rawCountries.features.filter(
  (f) => String(f.id ?? '') !== '010', // Exclude Antarctica for cleaner game map framing
);
const countriesGeoJson: GeoJSON.FeatureCollection = {
  type: 'FeatureCollection',
  features: filteredFeatures,
};

const baseProjection = geoNaturalEarth1().fitExtent(
  [
    [24, 24],
    [BASE_W - 24, BASE_H - 24],
  ],
  countriesGeoJson,
);
const basePathGenerator = geoPath(baseProjection);
const graticulePath = basePathGenerator(geoGraticule10()) ?? '';

const COUNTRY_SHAPES = filteredFeatures.map((feat, idx) => ({
  key: getCountryFeatureKey(feat, idx),
  d: basePathGenerator(feat) ?? '',
}));

interface ThreadPaint {
  stroke: string;
  glow: string;
  dotFill: string;
  animClass: string;
}

function resolveThreadPaint(threadIdOrColor?: string): ThreadPaint {
  const id = threadIdOrColor || DEFAULT_THREAD_COLOR_ID;
  switch (id) {
    case 'mint_breeze':
      return {
        stroke: '#68C3A3',
        glow: '#BBFFE3',
        dotFill: '#248669',
        animClass: 'chain-arc-mint',
      };
    case 'golden_trail':
      return {
        stroke: '#CFA53F',
        glow: '#FFEFD3',
        dotFill: '#FFD166',
        animClass: 'chain-arc-coral',
      };
    case 'rainbow_spark':
      return {
        stroke: 'url(#linkit-world-rainbow)',
        glow: '#FFEDE9',
        dotFill: '#FF7E67',
        animClass: 'chain-arc-animated',
      };
    case 'classic_coral':
      return {
        stroke: '#FF7E67',
        glow: '#FFEDE9',
        dotFill: '#E66B56',
        animClass: 'chain-arc-coral',
      };
    default:
      if (id.startsWith('#') || id.startsWith('rgb')) {
        return {
          stroke: id,
          glow: '#FFEDE9',
          dotFill: id,
          animClass: 'chain-arc-animated',
        };
      }
      return {
        stroke: '#FF7E67',
        glow: '#FFEDE9',
        dotFill: '#E66B56',
        animClass: 'chain-arc-coral',
      };
  }
}

function formatCountdownShort(expiresAt: string, nowMs: number): string {
  if (nowMs === 0) return '--:--:--';
  const remSec = Math.max(0, Math.floor((Date.parse(expiresAt) - nowMs) / 1000));
  const h = Math.floor(remSec / 3600);
  const m = Math.floor((remSec % 3600) / 60);
  const s = remSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function isValidCoord(lat?: number, lng?: number): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    !(lat === 0 && lng === 0)
  );
}

interface MapTransform {
  x: number;
  y: number;
  scale: number;
}

interface HolderPinGroup {
  id: string;
  bx: number;
  by: number;
  city: string;
  countryCode: string;
  holderUsername: string;
  holderDisplayName: string;
  holderAvatarUrl?: string;
  holderId: string;
  holderUsernames: string[];
  chains: GameLink[];
  hasMine: boolean;
  hasUrgent: boolean;
}

export interface PastelWorldMapProps {
  chains: GameLink[];
  filterMode?: 'all' | 'mine';
  currentUserId?: string | null;
  equippedThreadColor?: string;
  selectedChainId?: string | null;
  onSelectChain?: (chain: GameLink) => void;
  onOpenChainTray?: (linkId: string) => void;
  className?: string;
}

export function PastelWorldMap({
  chains,
  filterMode = 'all',
  currentUserId,
  equippedThreadColor,
  selectedChainId,
  onSelectChain,
  onOpenChainTray,
  className = '',
}: PastelWorldMapProps) {
  const router = useRouter();
  const { user, nowMs, openTray, openTutorial } = useGame();
  const { t, language } = useI18n();
  const cfg = getGameConfig();

  const activeUserId = currentUserId !== undefined ? currentUserId : user?.id ?? null;
  const userThreadColor = equippedThreadColor ?? user?.equippedThreadColor ?? DEFAULT_THREAD_COLOR_ID;

  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ width: number; height: number }>({
    width: 1024,
    height: 700,
  });
  const [transform, setTransform] = useState<MapTransform>({ x: 12, y: 80, scale: 1 });
  const initializedRef = useRef(false);

  const [activePinId, setActivePinId] = useState<string | null>(null);

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragStartRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);
  const pinchStartRef = useRef<{
    distance: number;
    centerX: number;
    centerY: number;
    originTransform: MapTransform;
  } | null>(null);
  const suppressClickRef = useRef(false);

  const computeDefaultTransform = useCallback(
    (w: number, h: number): MapTransform => {
      if (w < 640) {
        const s = Math.max(0.72, Math.min(1.15, (h * 0.5) / BASE_H));
        // Frame Americas / Atlantic / Europe nicely on narrow phones
        return {
          scale: s,
          x: (w - BASE_W * s) * 0.31,
          y: (h - BASE_H * s) * 0.47,
        };
      }
      const s = Math.max(0.85, Math.min((w * 0.94) / BASE_W, (h * 0.72) / BASE_H));
      return {
        scale: s,
        x: (w - BASE_W * s) / 2,
        y: (h - BASE_H * s) / 2,
      };
    },
    [],
  );

  const clampTransform = useCallback(
    (next: MapTransform, w: number, h: number): MapTransform => {
      const clampedScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, next.scale));
      const mapW = BASE_W * clampedScale;
      const mapH = BASE_H * clampedScale;
      const minX = Math.min(w - mapW - 40, 140 - mapW);
      const maxX = Math.max(40, w - 140);
      const minY = Math.min(h - mapH - 60, 140 - mapH);
      const maxY = Math.max(60, h - 140);

      return {
        scale: clampedScale,
        x: Math.min(maxX, Math.max(minX, next.x)),
        y: Math.min(maxY, Math.max(minY, next.y)),
      };
    },
    [],
  );

  // Measure container with ResizeObserver
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize({ width: rect.width, height: rect.height });
        if (!initializedRef.current) {
          initializedRef.current = true;
          setTransform(computeDefaultTransform(rect.width, rect.height));
        }
      }
    };

    updateSize();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateSize);
      ro.observe(el);
      return () => ro.disconnect();
    }

    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, [computeDefaultTransform]);

  // Native non-passive wheel zoom listener so scrolling doesn't trigger passive warning
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = el.getBoundingClientRect();
      const mouseX = event.clientX - rect.left;
      const mouseY = event.clientY - rect.top;
      const zoomFactor = event.deltaY < 0 ? 1.14 : 0.88;

      setTransform((prev) => {
        const nextScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, prev.scale * zoomFactor));
        const ratio = nextScale / prev.scale;
        return clampTransform(
          {
            scale: nextScale,
            x: mouseX - (mouseX - prev.x) * ratio,
            y: mouseY - (mouseY - prev.y) * ratio,
          },
          rect.width,
          rect.height,
        );
      });
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [clampTransform]);

  const zoomAtCenter = (factor: number) => {
    playTap();
    void hapticImpact('light');
    setTransform((prev) => {
      const cx = size.width / 2;
      const cy = size.height / 2;
      const nextScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, prev.scale * factor));
      const ratio = nextScale / prev.scale;
      return clampTransform(
        {
          scale: nextScale,
          x: cx - (cx - prev.x) * ratio,
          y: cy - (cy - prev.y) * ratio,
        },
        size.width,
        size.height,
      );
    });
  };

  const resetView = () => {
    playTap();
    void hapticImpact('light');
    setTransform(computeDefaultTransform(size.width, size.height));
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    // Ignore drag initiation from buttons / links inside overlay
    const target = event.target as HTMLElement;
    if (target.closest('button, a')) return;

    event.currentTarget.setPointerCapture(event.pointerId);
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointersRef.current.size === 1) {
      dragStartRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        originX: transform.x,
        originY: transform.y,
        moved: false,
      };
      pinchStartRef.current = null;
    } else if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const rect = event.currentTarget.getBoundingClientRect();
      pinchStartRef.current = {
        distance: Math.max(10, dist),
        centerX: (pts[0].x + pts[1].x) / 2 - rect.left,
        centerY: (pts[0].y + pts[1].y) / 2 - rect.top,
        originTransform: transform,
      };
      dragStartRef.current = null;
    }
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(event.pointerId)) return;
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const rect = event.currentTarget.getBoundingClientRect();
      const centerX = (pts[0].x + pts[1].x) / 2 - rect.left;
      const centerY = (pts[0].y + pts[1].y) / 2 - rect.top;

      const { distance, originTransform, centerX: startCX, centerY: startCY } =
        pinchStartRef.current;
      const factor = dist / distance;
      const nextScale = Math.min(
        MAX_SCALE,
        Math.max(MIN_SCALE, originTransform.scale * factor),
      );
      const ratio = nextScale / originTransform.scale;

      suppressClickRef.current = true;
      setTransform(
        clampTransform(
          {
            scale: nextScale,
            x: centerX - (startCX - originTransform.x) * ratio,
            y: centerY - (startCY - originTransform.y) * ratio,
          },
          size.width,
          size.height,
        ),
      );
      return;
    }

    if (dragStartRef.current && dragStartRef.current.pointerId === event.pointerId) {
      const dx = event.clientX - dragStartRef.current.startX;
      const dy = event.clientY - dragStartRef.current.startY;
      if (Math.hypot(dx, dy) > 4) {
        dragStartRef.current.moved = true;
        suppressClickRef.current = true;
      }
      if (dragStartRef.current.moved) {
        setTransform(
          clampTransform(
            {
              scale: transform.scale,
              x: dragStartRef.current.originX + dx,
              y: dragStartRef.current.originY + dy,
            },
            size.width,
            size.height,
          ),
        );
      }
    }
  };

  const handlePointerUpOrCancel = (event: ReactPointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(event.pointerId);
    if (pointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
    if (dragStartRef.current?.pointerId === event.pointerId) {
      const wasMoved = dragStartRef.current.moved;
      dragStartRef.current = null;
      if (!wasMoved) {
        suppressClickRef.current = false;
      } else {
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 60);
      }
    }
  };

  const highlightedCountryIds = useMemo(
    () => resolveHighlightedCountryFeatureIds(filteredFeatures, chains),
    [chains],
  );

  // Compute SVG routes & hop dots for each active chain
  const renderedRoutes = useMemo(() => {
    const hopDotsMap = new Map<string, { bx: number; by: number; stroke: string }>();

    const routes = chains.map((chain) => {
      const passes = [...(chain.passes ?? [])]
        .filter((p) => isValidCoord(p.lat, p.lng))
        .sort((a, b) => Date.parse(a.passedAt) - Date.parse(b.passedAt));

      const involvesUser =
        Boolean(activeUserId) &&
        (chain.currentHolderId === activeUserId ||
          chain.creatorId === activeUserId ||
          chain.previousHolderId === activeUserId ||
          passes.some((p) => p.toUserId === activeUserId || p.fromUserId === activeUserId));

      const threadId = involvesUser
        ? userThreadColor || chain.threadColorId
        : chain.threadColorId || DEFAULT_THREAD_COLOR_ID;
      const paint = resolveThreadPaint(threadId);

      const segments: Array<{ key: string; d: string }> = [];
      for (let i = 0; i < passes.length - 1; i += 1) {
        const from = passes[i];
        const to = passes[i + 1];
        if (from.lat === to.lat && from.lng === to.lng) continue;
        const d = basePathGenerator({
          type: 'LineString',
          coordinates: [
            [from.lng, from.lat],
            [to.lng, to.lat],
          ],
        });
        if (d) {
          segments.push({ key: `${chain.id}-${i}`, d });
        }
      }

      // Record intermediate hop dots (excluding final current holder spot)
      for (let i = 0; i < passes.length - 1; i += 1) {
        const pt = baseProjection([passes[i].lng, passes[i].lat]);
        if (pt) {
          const key = `${passes[i].lat.toFixed(2)},${passes[i].lng.toFixed(2)}`;
          if (!hopDotsMap.has(key)) {
            hopDotsMap.set(key, { bx: pt[0], by: pt[1], stroke: paint.dotFill });
          }
        }
      }

      const fullPath = segments.map((s) => s.d).join(' ');
      const isHighlighted =
        selectedChainId === chain.id || chain.currentHolderId === activeUserId;

      return {
        chain,
        paint,
        segments,
        fullPath,
        isHighlighted,
        travelDuration: `${Math.max(2.6, Math.min(7, segments.length * 1.35)).toFixed(1)}s`,
      };
    });

    return {
      routes,
      hopDots: Array.from(hopDotsMap.entries()).map(([key, val]) => ({ key, ...val })),
    };
  }, [activeUserId, chains, selectedChainId, userThreadColor]);

  // Group holder pins cleanly by holder location
  const pinGroups = useMemo<HolderPinGroup[]>(() => {
    const groups = new Map<string, HolderPinGroup>();

    for (const chain of chains) {
      const sortedPasses = [...(chain.passes ?? [])]
        .filter((p) => isValidCoord(p.lat, p.lng))
        .sort((a, b) => Date.parse(a.passedAt) - Date.parse(b.passedAt));
      const lastPass: LinkPass | undefined = sortedPasses[sortedPasses.length - 1];

      let lat = lastPass?.lat;
      let lng = lastPass?.lng;
      if (!isValidCoord(lat, lng) && chain.currentHolderId === user?.id && user && isValidCoord(user.lat, user.lng)) {
        lat = user.lat;
        lng = user.lng;
      }
      if (!isValidCoord(lat, lng)) continue;

      const projected = baseProjection([lng!, lat!]);
      if (!projected) continue;

      const groupKey = `${lat!.toFixed(2)},${lng!.toFixed(2)}`;
      const totalMs = (chain.durationHours + chain.bonusHours) * 3600_000;
      const remMs = nowMs > 0 ? Math.max(0, Date.parse(chain.expiresAt) - nowMs) : totalMs;
      const isUrgent =
        nowMs > 0 && totalMs > 0 && remMs / totalMs < cfg.lowTimeThresholdRatio;
      const isMine = Boolean(activeUserId && chain.currentHolderId === activeUserId);

      const resolvedCity = !isUnknownLocationValue(chain.currentHolderCity)
        ? chain.currentHolderCity!.trim()
        : !isUnknownLocationValue(lastPass?.city)
          ? lastPass!.city.trim()
          : t('common.globalLocation');
      const resolvedCountryCode =
        chain.currentHolderCountryCode && chain.currentHolderCountryCode !== 'XX'
          ? chain.currentHolderCountryCode
          : lastPass?.countryCode && lastPass.countryCode !== 'XX'
            ? lastPass.countryCode
            : 'XX';
      const holderUsername = chain.currentHolderUsername || lastPass?.toUsername || 'player';
      const holderDisplayName =
        chain.currentHolderDisplayName ||
        lastPass?.toDisplayName ||
        holderUsername ||
        'Player';
      const holderAvatarUrl = chain.currentHolderAvatarUrl || lastPass?.toAvatarUrl || undefined;

      const existing = groups.get(groupKey);
      if (existing) {
        existing.chains.push(chain);
        existing.hasMine = existing.hasMine || isMine;
        existing.hasUrgent = existing.hasUrgent || isUrgent;
        if (!existing.holderUsernames.includes(holderUsername)) {
          existing.holderUsernames.push(holderUsername);
        }
        if (isMine && existing.holderId !== activeUserId) {
          existing.holderId = chain.currentHolderId;
          existing.holderUsername = holderUsername;
          existing.holderDisplayName = holderDisplayName;
          existing.holderAvatarUrl = holderAvatarUrl;
        }
        if (
          existing.city === t('common.globalLocation') &&
          resolvedCity !== t('common.globalLocation')
        ) {
          existing.city = resolvedCity;
        }
        if (existing.countryCode === 'XX' && resolvedCountryCode !== 'XX') {
          existing.countryCode = resolvedCountryCode;
        }
      } else {
        groups.set(groupKey, {
          id: groupKey,
          bx: projected[0],
          by: projected[1],
          city: resolvedCity,
          countryCode: resolvedCountryCode,
          holderUsername,
          holderDisplayName,
          holderAvatarUrl,
          holderId: chain.currentHolderId,
          holderUsernames: [holderUsername],
          chains: [chain],
          hasMine: isMine,
          hasUrgent: isUrgent,
        });
      }
    }

    return Array.from(groups.values());
  }, [activeUserId, cfg.lowTimeThresholdRatio, chains, nowMs, t, user]);

  const activePin = useMemo(
    () => pinGroups.find((p) => p.id === activePinId) ?? null,
    [activePinId, pinGroups],
  );

  // Close pin preview if selected pin is filtered out
  useEffect(() => {
    if (activePinId && !pinGroups.some((p) => p.id === activePinId)) {
      setActivePinId(null);
    }
  }, [activePinId, pinGroups]);

  const positionedPins = useMemo(() => {
    interface RectBox {
      left: number;
      right: number;
      top: number;
      bottom: number;
    }

    const boxesOverlap = (a: RectBox, b: RectBox) =>
      a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

    const overlapArea = (a: RectBox, b: RectBox) => {
      const xOverlap = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
      const yOverlap = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
      return xOverlap * yOverlap;
    };

    const visible = pinGroups
      .map((pin) => {
        const sx = pin.bx * transform.scale + transform.x;
        const sy = pin.by * transform.scale + transform.y;
        return { pin, sx, sy };
      })
      .filter(
        ({ sx, sy }) =>
          sx >= -80 && sx <= size.width + 80 && sy >= -80 && sy <= size.height + 80,
      );

    // Deterministic priority: selected/mine/urgent/multi-chain first, southern pins slightly earlier so northern neighbors flip above cleanly
    const ordered = [...visible].sort((a, b) => {
      const selDiff =
        Number(b.pin.id === activePinId) - Number(a.pin.id === activePinId);
      if (selDiff !== 0) return selDiff;
      const mineDiff = Number(b.pin.hasMine) - Number(a.pin.hasMine);
      if (mineDiff !== 0) return mineDiff;
      const urgentDiff = Number(b.pin.hasUrgent) - Number(a.pin.hasUrgent);
      if (urgentDiff !== 0) return urgentDiff;
      const countDiff = b.pin.chains.length - a.pin.chains.length;
      if (countDiff !== 0) return countDiff;
      const southDiff = b.sy - a.sy;
      if (Math.abs(southDiff) > 4) return southDiff;
      return a.pin.id.localeCompare(b.pin.id);
    });

    const avatarBoxes: Array<{ id: string; box: RectBox }> = visible.map(({ pin, sx, sy }) => ({
      id: pin.id,
      box: {
        left: sx - 18,
        right: sx + 18,
        top: sy - 20,
        bottom: sy + 20,
      },
    }));

    const placedLabels: RectBox[] = [];
    const placementById = new Map<
      string,
      { placement: 'below' | 'above'; offsetX: number; offsetY: number }
    >();

    for (const { pin, sx, sy } of ordered) {
      const pillW = Math.max(68, Math.round(pin.city.length * 7.0 + 38));
      const halfW = pillW / 2;
      const pillH = 22;

      let baseEdgeOffsetX = 0;
      if (sx < 85) {
        baseEdgeOffsetX = Math.max(0, Math.min(halfW + 8 - sx, 58));
      } else if (sx > size.width - 85) {
        baseEdgeOffsetX = -Math.max(0, Math.min(sx + halfW + 8 - size.width, 58));
      }

      const clampCenterX = (rawCx: number) => {
        if (sx < -10 || sx > size.width + 10) return rawCx;
        const minCx = halfW + 6;
        const maxCx = Math.max(minCx, size.width - halfW - 6);
        return Math.min(maxCx, Math.max(minCx, rawCx));
      };

      const candidates: Array<{
        placement: 'below' | 'above';
        rawOffsetX: number;
        offsetY: number;
      }> = [
        { placement: 'below', rawOffsetX: baseEdgeOffsetX, offsetY: 0 },
        { placement: 'above', rawOffsetX: baseEdgeOffsetX, offsetY: 0 },
        { placement: 'above', rawOffsetX: baseEdgeOffsetX + 54, offsetY: -2 },
        { placement: 'above', rawOffsetX: baseEdgeOffsetX - 54, offsetY: -2 },
        { placement: 'below', rawOffsetX: baseEdgeOffsetX - 54, offsetY: 2 },
        { placement: 'below', rawOffsetX: baseEdgeOffsetX + 54, offsetY: 2 },
        { placement: 'below', rawOffsetX: baseEdgeOffsetX - 68, offsetY: 2 },
        { placement: 'below', rawOffsetX: baseEdgeOffsetX + 68, offsetY: 2 },
        { placement: 'above', rawOffsetX: baseEdgeOffsetX + 68, offsetY: -2 },
        { placement: 'above', rawOffsetX: baseEdgeOffsetX - 68, offsetY: -2 },
        { placement: 'above', rawOffsetX: baseEdgeOffsetX, offsetY: -24 },
        { placement: 'below', rawOffsetX: baseEdgeOffsetX, offsetY: 24 },
      ];

      let bestChoice = {
        placement: 'below' as 'below' | 'above',
        offsetX: clampCenterX(sx + baseEdgeOffsetX) - sx,
        offsetY: 0,
        box: { left: 0, right: 0, top: 0, bottom: 0 },
      };
      let bestScore = Number.POSITIVE_INFINITY;

      for (const cand of candidates) {
        const cx = clampCenterX(sx + cand.rawOffsetX);
        const offsetX = cx - sx;
        const cy =
          cand.placement === 'below'
            ? sy + 20 + 4 + pillH / 2 + cand.offsetY
            : sy - 20 - 4 - pillH / 2 + cand.offsetY;

        const box: RectBox = {
          left: cx - halfW - 5,
          right: cx + halfW + 5,
          top: cy - pillH / 2 - 4,
          bottom: cy + pillH / 2 + 4,
        };

        let penalty = 0;
        for (const placed of placedLabels) {
          if (boxesOverlap(box, placed)) {
            penalty += overlapArea(box, placed) + 100;
          }
        }
        for (const av of avatarBoxes) {
          if (av.id === pin.id) continue;
          if (boxesOverlap(box, av.box)) {
            penalty += overlapArea(box, av.box) + 80;
          }
        }

        if (penalty === 0) {
          bestChoice = {
            placement: cand.placement,
            offsetX,
            offsetY: cand.offsetY,
            box,
          };
          bestScore = 0;
          break;
        }

        if (penalty < bestScore) {
          bestScore = penalty;
          bestChoice = {
            placement: cand.placement,
            offsetX,
            offsetY: cand.offsetY,
            box,
          };
        }
      }

      placedLabels.push(bestChoice.box);
      placementById.set(pin.id, {
        placement: bestChoice.placement,
        offsetX: bestChoice.offsetX,
        offsetY: bestChoice.offsetY,
      });
    }

    return visible.map(({ pin, sx, sy }) => ({
      pin,
      sx,
      sy,
      labelLayout: placementById.get(pin.id) ?? {
        placement: 'below' as const,
        offsetX: 0,
        offsetY: 0,
      },
    }));
  }, [activePinId, pinGroups, size.height, size.width, transform.scale, transform.x, transform.y]);

  const strokeScale = Math.pow(transform.scale, 0.68);

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUpOrCancel}
      onPointerCancel={handlePointerUpOrCancel}
      onClick={(e) => {
        if (suppressClickRef.current) return;
        const target = e.target as HTMLElement;
        if (
          !target.closest('[data-map-pin="true"]') &&
          !target.closest('[data-pin-card="true"]') &&
          !target.closest('[data-map-controls="true"]')
        ) {
          setActivePinId(null);
        }
      }}
      className={[
        'relative w-full h-full bg-ocean-blue overflow-hidden select-none touch-none cursor-grab active:cursor-grabbing',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {/* Interactive SVG Cartography + Animated Chain Routes */}
      <svg
        width="100%"
        height="100%"
        className="absolute inset-0 block pointer-events-none"
        role="img"
        aria-label="Global LinkIt World Map"
      >
        <defs>
          <linearGradient
            id="linkit-world-rainbow"
            gradientUnits="userSpaceOnUse"
            x1="80"
            y1="60"
            x2="920"
            y2="460"
          >
            <stop offset="0%" stopColor="#FF7E67" />
            <stop offset="33%" stopColor="#FFD166" />
            <stop offset="68%" stopColor="#68C3A3" />
            <stop offset="100%" stopColor="#5AA9E6" />
          </linearGradient>

          <filter id="linkit-land-shadow" x="-5%" y="-5%" width="110%" height="115%">
            <feDropShadow
              dx="0"
              dy="3"
              stdDeviation="0"
              floodColor="#9BC5E6"
              floodOpacity="0.65"
            />
          </filter>
        </defs>

        <g transform={`translate(${transform.x}, ${transform.y}) scale(${transform.scale})`}>
          {/* Soft Ocean Graticules */}
          <path
            d={graticulePath}
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity={0.34}
            strokeWidth={0.8 / strokeScale}
            strokeDasharray="4 6"
          />

          {/* Monument Valley Pastel Ocean Clouds */}
          <g fill="#FFFFFF" fillOpacity={0.5}>
            <rect x="82" y="130" width="68" height="14" rx="7" />
            <rect x="440" y="340" width="84" height="14" rx="7" />
            <rect x="850" y="110" width="62" height="13" rx="6.5" />
            <rect x="650" y="395" width="76" height="14" rx="7" />
          </g>

          {/* Continents & Countries */}
          <g filter="url(#linkit-land-shadow)">
            {COUNTRY_SHAPES.map((country) => {
              const isHighlighted = highlightedCountryIds.has(country.key);
              const fill = isHighlighted
                ? filterMode === 'mine'
                  ? '#FFA892'
                  : '#8FD3A5'
                : '#EFE7D8';
              const stroke = isHighlighted
                ? filterMode === 'mine'
                  ? '#E57057'
                  : '#5FB27E'
                : '#DDD0BC';

              return (
                <path
                  key={country.key}
                  d={country.d}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={(isHighlighted ? 0.95 : 0.65) / strokeScale}
                  strokeLinejoin="round"
                  className="transition-colors duration-300"
                />
              );
            })}
          </g>

          {/* Historical City Hop Nodes */}
          {renderedRoutes.hopDots.map((dot) => (
            <g key={dot.key}>
              <circle
                cx={dot.bx}
                cy={dot.by}
                r={5.5 / strokeScale}
                fill="#FFFFFF"
                fillOpacity={0.88}
              />
              <circle
                cx={dot.bx}
                cy={dot.by}
                r={3.2 / strokeScale}
                fill={dot.stroke}
              />
            </g>
          ))}

          {/* Active Chain Curved Route Arcs & Traveling Spark */}
          {renderedRoutes.routes.map(({ chain, paint, segments, fullPath, isHighlighted, travelDuration }) => (
            <g key={chain.id} opacity={isHighlighted ? 1 : 0.88}>
              {segments.map((seg) => (
                <g key={seg.key}>
                  {/* Soft Pastel Glow Underlay */}
                  <path
                    d={seg.d}
                    fill="none"
                    stroke={paint.glow}
                    strokeWidth={(isHighlighted ? 7.5 : 5.5) / strokeScale}
                    strokeLinecap="round"
                    strokeOpacity={0.65}
                  />
                  {/* Animated Dashed Route Thread */}
                  <path
                    d={seg.d}
                    fill="none"
                    stroke={paint.stroke}
                    strokeWidth={(isHighlighted ? 3.4 : 2.5) / strokeScale}
                    strokeLinecap="round"
                    className={paint.animClass}
                  />
                </g>
              ))}

              {/* Animated Traveling Spark Dot */}
              {fullPath && (
                <g>
                  <circle
                    r={(isHighlighted ? 6.5 : 5) / strokeScale}
                    fill={paint.glow}
                    fillOpacity={0.75}
                  >
                    <animateMotion
                      dur={travelDuration}
                      repeatCount="indefinite"
                      path={fullPath}
                    />
                  </circle>
                  <circle
                    r={(isHighlighted ? 3.5 : 2.8) / strokeScale}
                    fill={paint.dotFill}
                    stroke="#FFFFFF"
                    strokeWidth={1.2 / strokeScale}
                  >
                    <animateMotion
                      dur={travelDuration}
                      repeatCount="indefinite"
                      path={fullPath}
                    />
                  </circle>
                </g>
              )}
            </g>
          ))}
        </g>
      </svg>

      {/* Interactive City / Holder Avatar Pins */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {positionedPins.map(({ pin, sx, sy, labelLayout }) => {
          const isSelected = activePinId === pin.id;
          const ringBg = pin.hasUrgent
            ? 'bg-terracotta'
            : pin.hasMine
              ? 'bg-soft-coral'
              : 'bg-mint-green';
          const pulseBg = pin.hasUrgent
            ? 'bg-terracotta/50'
            : pin.hasMine
              ? 'bg-soft-coral/45'
              : 'bg-mint-green/45';

          return (
            <button
              key={pin.id}
              type="button"
              data-map-pin="true"
              style={{
                left: `${sx}px`,
                top: `${sy}px`,
                transform: 'translate(-50%, -50%)',
              }}
              onClick={() => {
                if (suppressClickRef.current) return;
                playTap();
                void hapticImpact('light');
                const primaryChain = pin.chains[0];
                if (primaryChain) {
                  onSelectChain?.(primaryChain);
                }
                if (isSelected && pin.chains.length === 1 && primaryChain) {
                  router.push(`/chain/${primaryChain.shortCode}`);
                  return;
                }
                setActivePinId(pin.id);
              }}
              aria-label={`${pin.city} — @${pin.holderUsername}`}
              className={[
                'absolute pointer-events-auto flex items-center justify-center group focus-visible:outline-none',
                isSelected ? 'z-20' : 'z-10 hover:z-20',
              ].join(' ')}
            >
              <span className="relative flex items-center justify-center">
                {/* Pulsing Beacon Ring on Current Holders */}
                <span
                  aria-hidden="true"
                  className={[
                    'absolute inset-0 rounded-full animate-ping',
                    pulseBg,
                  ].join(' ')}
                />

                {/* Tactile Pin Frame */}
                <span
                  className={[
                    'relative p-0.5 rounded-full shadow-[0_6px_14px_rgba(50,48,46,0.2)] transition-transform duration-pin-pop ease-pin-pop',
                    ringBg,
                    isSelected ? 'scale-[1.14] ring-2 ring-ink' : 'group-hover:scale-110',
                  ].join(' ')}
                >
                  <Avatar
                    src={pin.holderAvatarUrl}
                    alt={pin.holderDisplayName}
                    size="sm"
                    ringColor="border-surface-card"
                  />

                  {pin.chains.length > 1 ? (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-butter-yellow text-ink border-2 border-surface-card font-label text-[10px] leading-none flex items-center justify-center tabular-nums shadow-sm">
                      {pin.chains.length}
                    </span>
                  ) : (
                    <span
                      aria-hidden="true"
                      className={[
                        'absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-surface-card',
                        pin.hasUrgent ? 'bg-terracotta' : 'bg-mint-green',
                      ].join(' ')}
                    />
                  )}
                </span>
              </span>

              {/* City Name Pill (edge-clamped & collision-resolved above or below avatar) */}
              <span
                data-pin-label="true"
                style={{
                  transform: `translateX(calc(-50% + ${labelLayout.offsetX.toFixed(1)}px)) translateY(${labelLayout.offsetY}px)`,
                }}
                className={[
                  'absolute left-1/2 font-label text-[11px] leading-tight text-ink bg-surface-card px-2 py-0.5 rounded-full shadow-[0_4px_10px_rgba(50,48,46,0.14)] border border-border-soft whitespace-nowrap flex items-center gap-1',
                  labelLayout.placement === 'above'
                    ? 'bottom-[calc(100%+4px)]'
                    : 'top-[calc(100%+4px)]',
                ].join(' ')}
              >
                <span>{countryFlagEmoji(pin.countryCode)}</span>
                <span>{pin.city}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Zoom & Reset Floating Controls */}
      <div
        data-map-controls="true"
        className="absolute right-3 sm:right-4 top-[132px] pt-safe z-20 flex flex-col gap-1.5"
      >
        <button
          type="button"
          onClick={() => zoomAtCenter(1.3)}
          aria-label="Zoom in"
          className="w-10 h-10 rounded-full bg-surface-card text-ink border-b-4 border-border-soft shadow-pill flex items-center justify-center hover:bg-warm-cream active:translate-y-0.5 active:border-b-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => zoomAtCenter(0.76)}
          aria-label="Zoom out"
          className="w-10 h-10 rounded-full bg-surface-card text-ink border-b-4 border-border-soft shadow-pill flex items-center justify-center hover:bg-warm-cream active:translate-y-0.5 active:border-b-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
        >
          <Minus className="w-4 h-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={resetView}
          aria-label={t('home.resetView')}
          title={t('home.resetView')}
          className="w-10 h-10 rounded-full bg-surface-card text-ink border-b-4 border-border-soft shadow-pill flex items-center justify-center hover:bg-warm-cream active:translate-y-0.5 active:border-b-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
        >
          <LocateFixed className="w-4 h-4 text-coral-lip" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => openTutorial()}
          aria-label={t('home.openTutorial')}
          title={t('home.openTutorial')}
          className="w-10 h-10 rounded-full bg-surface-card text-ink border-b-4 border-border-soft shadow-pill flex items-center justify-center hover:bg-warm-cream active:translate-y-0.5 active:border-b-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
        >
          <HelpCircle className="w-4 h-4 text-ink-muted" aria-hidden="true" />
        </button>
      </div>

      {/* Selected Pin Preview Tooltip Card */}
      <AnimatePresence>
        {activePin && (
          <motion.div
            data-pin-card="true"
            initial={{ opacity: 0, y: -10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.96 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="absolute top-[128px] pt-safe left-1/2 -translate-x-1/2 z-30 w-[min(340px,calc(100vw-32px))] bg-surface-card rounded-xl border-2 border-border-soft border-b-4 shadow-card p-3.5"
          >
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <Avatar
                  src={activePin.holderAvatarUrl}
                  alt={activePin.holderDisplayName}
                  size="sm"
                  online
                  ringColor={activePin.hasMine ? 'border-soft-coral' : 'border-mint-green'}
                />
                <div className="min-w-0">
                  <p className="font-title text-title-sm text-ink truncate">
                    {countryFlagEmoji(activePin.countryCode)} {activePin.city}
                  </p>
                  <p className="font-label text-label-sm text-ink-muted truncate">
                    {activePin.holderUsernames.length > 1
                      ? t('map.playersCount', { count: activePin.holderUsernames.length })
                      : `@${activePin.holderUsername}`}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActivePinId(null)}
                aria-label={t('common.close')}
                className="w-7 h-7 rounded-full bg-surface-subtle text-ink-muted hover:text-ink flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-col gap-2 max-h-[190px] overflow-y-auto">
              {activePin.chains.map((chain) => {
                const matMeta = MATERIAL_METADATA[chain.material];
                const isMine = Boolean(activeUserId && chain.currentHolderId === activeUserId);
                const totalMs = (chain.durationHours + chain.bonusHours) * 3600_000;
                const remMs = nowMs > 0 ? Math.max(0, Date.parse(chain.expiresAt) - nowMs) : totalMs;
                const urgent =
                  nowMs > 0 && totalMs > 0 && remMs / totalMs < cfg.lowTimeThresholdRatio;

                return (
                  <div
                    key={chain.id}
                    className={[
                      'rounded-lg p-2.5 border flex items-center justify-between gap-2',
                      urgent
                        ? 'bg-terracotta-tint border-terracotta/50'
                        : 'bg-warm-cream border-border-soft',
                    ].join(' ')}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono text-mono-sm text-ink">
                          #{chain.shortCode}
                        </span>
                        <Badge variant={urgent ? 'terracotta' : 'yellow'}>
                          {matMeta.label[language]}
                        </Badge>
                      </div>

                      <div className="flex items-center gap-2 mt-1 font-label text-[11px] text-ink-muted">
                        <span
                          className={[
                            'inline-flex items-center gap-1 font-mono tabular-nums',
                            urgent ? 'text-terracotta-ink font-bold' : '',
                          ].join(' ')}
                        >
                          <Clock className="w-3 h-3" aria-hidden="true" />
                          {formatCountdownShort(chain.expiresAt, nowMs)}
                        </span>
                        <span>•</span>
                        <span>{formatDistanceKm(chain.totalDistanceKm)}</span>
                        {activePin.holderUsernames.length > 1 && chain.currentHolderUsername && (
                          <>
                            <span>•</span>
                            <span className="truncate max-w-[90px]">
                              @{chain.currentHolderUsername}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {isMine && (
                        <TactileButton
                          variant={urgent ? 'terracotta' : 'coral'}
                          size="sm"
                          onClick={() => {
                            setActivePinId(null);
                            if (onOpenChainTray) {
                              onOpenChainTray(chain.id);
                            } else {
                              openTray(chain.id);
                            }
                          }}
                        >
                          <Send className="w-3.5 h-3.5" aria-hidden="true" />
                        </TactileButton>
                      )}
                      <Link
                        href={`/chain/${chain.shortCode}`}
                        onClick={() => playTap()}
                        className="inline-flex items-center gap-1 rounded-xl bg-surface-card border border-border-soft border-b-2 px-2.5 py-1.5 font-label text-label-sm text-ink hover:bg-surface-subtle transition-colors"
                      >
                        <span>{t('home.viewChain')}</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default PastelWorldMap;
