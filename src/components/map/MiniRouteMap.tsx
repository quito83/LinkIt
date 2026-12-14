'use client';

import { useId, useMemo } from 'react';
import { geoGraticule10, geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import worldAtlas from 'world-atlas/countries-110m.json';
import { DEFAULT_THREAD_COLOR_ID } from '@/config/gameConfig';
import {
  getCountryFeatureKey,
  resolveHighlightedCountryFeatureIdsFromPasses,
} from '@/lib/countryIso';
import type { LinkPass } from '@/types/game';

const MINI_W = 600;
const MINI_H = 300;

const topology = worldAtlas as unknown as Topology<{
  countries: GeometryCollection<{ name?: string }>;
}>;

const rawCountries = feature(topology, topology.objects.countries);
const filteredFeatures = rawCountries.features.filter(
  (f) => String(f.id ?? '') !== '010',
);
const countriesGeoJson: GeoJSON.FeatureCollection = {
  type: 'FeatureCollection',
  features: filteredFeatures,
};

function isValidCoord(lat?: number, lng?: number): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    !(lat === 0 && lng === 0)
  );
}

function resolveMiniThreadStroke(
  threadColor: string | undefined,
  gradientId: string,
): { stroke: string; glow: string; dotFill: string } {
  const id = threadColor || DEFAULT_THREAD_COLOR_ID;
  switch (id) {
    case 'mint_breeze':
      return { stroke: '#68C3A3', glow: '#BBFFE3', dotFill: '#248669' };
    case 'golden_trail':
      return { stroke: '#CFA53F', glow: '#FFEFD3', dotFill: '#FFD166' };
    case 'rainbow_spark':
      return {
        stroke: `url(#${gradientId})`,
        glow: '#FFEDE9',
        dotFill: '#FF7E67',
      };
    case 'classic_coral':
      return { stroke: '#FF7E67', glow: '#FFEDE9', dotFill: '#E66B56' };
    default:
      if (id.startsWith('#') || id.startsWith('rgb')) {
        return { stroke: id, glow: '#FFEDE9', dotFill: id };
      }
      return { stroke: '#FF7E67', glow: '#FFEDE9', dotFill: '#E66B56' };
  }
}

export interface MiniRouteMapProps {
  passes: LinkPass[];
  threadColor?: string;
  className?: string;
}

export function MiniRouteMap({
  passes,
  threadColor,
  className = '',
}: MiniRouteMapProps) {
  const uid = useId().replace(/:/g, '');
  const gradientId = `mini-rainbow-${uid}`;
  const shadowId = `mini-shadow-${uid}`;

  const sortedValidPasses = useMemo(
    () =>
      [...passes]
        .filter((p) => isValidCoord(p.lat, p.lng))
        .sort((a, b) => Date.parse(a.passedAt) - Date.parse(b.passedAt)),
    [passes],
  );

  const {
    countryPaths,
    graticulePath,
    segments,
    fullPath,
    hopMarkers,
  } = useMemo(() => {
    const projection = geoNaturalEarth1();

    if (sortedValidPasses.length === 0) {
      projection.fitExtent(
        [
          [16, 14],
          [MINI_W - 16, MINI_H - 14],
        ],
        countriesGeoJson,
      );
    } else {
      const lngs = sortedValidPasses.map((p) => p.lng);
      const lats = sortedValidPasses.map((p) => p.lat);
      const minLng = Math.min(...lngs);
      const maxLng = Math.max(...lngs);
      const minLat = Math.min(...lats);
      const maxLat = Math.max(...lats);
      const lngSpan = maxLng - minLng;
      const latSpan = maxLat - minLat;

      if (lngSpan > 150) {
        // Intercontinental / trans-Pacific chains read best across full globe
        projection.fitExtent(
          [
            [14, 14],
            [MINI_W - 14, MINI_H - 14],
          ],
          countriesGeoJson,
        );
      } else {
        const padLng = Math.max(18, lngSpan * 0.35);
        const padLat = Math.max(12, latSpan * 0.38);
        const boundsFeature: GeoJSON.Feature<GeoJSON.MultiPoint> = {
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'MultiPoint',
            coordinates: [
              [Math.max(-178, minLng - padLng), Math.max(-75, minLat - padLat)],
              [Math.min(178, maxLng + padLng), Math.min(82, maxLat + padLat)],
              ...sortedValidPasses.map((p): [number, number] => [p.lng, p.lat]),
            ],
          },
        };
        projection.fitExtent(
          [
            [28, 24],
            [MINI_W - 28, MINI_H - 24],
          ],
          boundsFeature,
        );
      }
    }

    const pathGen = geoPath(projection);
    const highlightedIds = resolveHighlightedCountryFeatureIdsFromPasses(
      filteredFeatures,
      sortedValidPasses,
    );
    const cPaths = filteredFeatures.map((feat, idx) => {
      const key = getCountryFeatureKey(feat, idx);
      const isHighlighted = highlightedIds.has(key);
      return {
        key,
        d: pathGen(feat) ?? '',
        fill: isHighlighted ? '#8FD3A5' : '#EFE7D8',
        stroke: isHighlighted ? '#5FB27E' : '#DDD0BC',
      };
    });

    const grat = pathGen(geoGraticule10()) ?? '';

    const segs: Array<{ key: string; d: string }> = [];
    for (let i = 0; i < sortedValidPasses.length - 1; i += 1) {
      const from = sortedValidPasses[i];
      const to = sortedValidPasses[i + 1];
      if (from.lat === to.lat && from.lng === to.lng) continue;
      const d = pathGen({
        type: 'LineString',
        coordinates: [
          [from.lng, from.lat],
          [to.lng, to.lat],
        ],
      });
      if (d) {
        segs.push({ key: `${from.id}-${to.id}-${i}`, d });
      }
    }

    const markers = sortedValidPasses
      .map((pass, idx) => {
        const pt = projection([pass.lng, pass.lat]);
        if (!pt) return null;
        return {
          key: pass.id,
          x: pt[0],
          y: pt[1],
          city: pass.city,
          step: idx + 1,
          isFirst: idx === 0,
          isLast: idx === sortedValidPasses.length - 1,
          avatarUrl: pass.toAvatarUrl,
        };
      })
      .filter((m): m is NonNullable<typeof m> => m !== null);

    return {
      countryPaths: cPaths,
      graticulePath: grat,
      segments: segs,
      fullPath: segs.map((s) => s.d).join(' '),
      hopMarkers: markers,
    };
  }, [sortedValidPasses]);

  const paint = resolveMiniThreadStroke(threadColor, gradientId);
  const firstCity = hopMarkers[0];
  const lastCity = hopMarkers[hopMarkers.length - 1];

  return (
    <div
      className={[
        'relative w-full overflow-hidden rounded-xl bg-ocean-blue border-2 border-border-soft border-b-4 shadow-card',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <svg
        viewBox={`0 0 ${MINI_W} ${MINI_H}`}
        className="w-full h-auto block select-none"
        role="img"
        aria-label="Chain journey route map"
      >
        <defs>
          <linearGradient
            id={gradientId}
            gradientUnits="userSpaceOnUse"
            x1="40"
            y1="40"
            x2={MINI_W - 40}
            y2={MINI_H - 40}
          >
            <stop offset="0%" stopColor="#FF7E67" />
            <stop offset="35%" stopColor="#FFD166" />
            <stop offset="70%" stopColor="#68C3A3" />
            <stop offset="100%" stopColor="#5AA9E6" />
          </linearGradient>
          <filter id={shadowId} x="-5%" y="-5%" width="110%" height="115%">
            <feDropShadow
              dx="0"
              dy="2"
              stdDeviation="0"
              floodColor="#9BC5E6"
              floodOpacity="0.6"
            />
          </filter>
        </defs>

        {/* Soft Grid */}
        <path
          d={graticulePath}
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity={0.35}
          strokeWidth={0.8}
          strokeDasharray="4 5"
        />

        {/* Decorative Clouds */}
        <g fill="#FFFFFF" fillOpacity={0.5}>
          <rect x="34" y="28" width="44" height="10" rx="5" />
          <rect x="498" y="42" width="52" height="10" rx="5" />
          <rect x="255" y="254" width="58" height="10" rx="5" />
        </g>

        {/* Land */}
        <g filter={`url(#${shadowId})`}>
          {countryPaths.map((c) => (
            <path
              key={c.key}
              d={c.d}
              fill={c.fill}
              stroke={c.stroke}
              strokeWidth={0.65}
              strokeLinejoin="round"
            />
          ))}
        </g>

        {/* Animated Route Arcs */}
        {segments.map((seg) => (
          <g key={seg.key}>
            <path
              d={seg.d}
              fill="none"
              stroke={paint.glow}
              strokeWidth={6}
              strokeLinecap="round"
              strokeOpacity={0.7}
            />
            <path
              d={seg.d}
              fill="none"
              stroke={paint.stroke}
              strokeWidth={3}
              strokeLinecap="round"
              className="chain-arc-coral"
            />
          </g>
        ))}

        {/* Traveling Spark */}
        {fullPath && (
          <circle
            r={4.2}
            fill={paint.dotFill}
            stroke="#FFFFFF"
            strokeWidth={1.5}
          >
            <animateMotion
              dur={`${Math.max(2.4, segments.length * 1.2).toFixed(1)}s`}
              repeatCount="indefinite"
              path={fullPath}
            />
          </circle>
        )}

        {/* Hop Pins */}
        {hopMarkers.map((marker) => {
          const fill = marker.isLast
            ? '#FF7E67'
            : marker.isFirst
              ? '#68C3A3'
              : '#FFD166';
          const radius = marker.isLast || marker.isFirst ? 10 : 7.5;

          return (
            <g key={marker.key}>
              {marker.isLast && (
                <circle
                  cx={marker.x}
                  cy={marker.y}
                  r={16}
                  fill="#FF7E67"
                  fillOpacity={0.25}
                />
              )}
              <circle
                cx={marker.x}
                cy={marker.y}
                r={radius}
                fill={fill}
                stroke="#FFFFFF"
                strokeWidth={2}
              />
              <text
                x={marker.x}
                y={marker.y + 3.5}
                textAnchor="middle"
                fontSize={marker.isLast || marker.isFirst ? '9.5' : '8'}
                fontWeight="700"
                fill="#32302E"
              >
                {marker.step}
              </text>
            </g>
          );
        })}

        {/* Origin & Latest City Callout Pills */}
        {firstCity && (
          <g transform={`translate(${Math.min(Math.max(firstCity.x, 54), MINI_W - 54)}, ${Math.min(MINI_H - 14, firstCity.y + 22)})`}>
            <rect
              x="-44"
              y="-9"
              width="88"
              height="18"
              rx="9"
              fill="#FFFFFF"
              stroke="#E6E2DF"
              strokeWidth="1"
            />
            <text
              x="0"
              y="3.5"
              textAnchor="middle"
              fontSize="10"
              fontWeight="600"
              fill="#32302E"
            >
              {firstCity.city.length > 13
                ? `${firstCity.city.slice(0, 12)}…`
                : firstCity.city}
            </text>
          </g>
        )}

        {lastCity && lastCity.key !== firstCity?.key && (
          <g transform={`translate(${Math.min(Math.max(lastCity.x, 54), MINI_W - 54)}, ${Math.max(18, lastCity.y - 20)})`}>
            <rect
              x="-46"
              y="-9"
              width="92"
              height="18"
              rx="9"
              fill="#FFFFFF"
              stroke="#FF7E67"
              strokeWidth="1.2"
            />
            <text
              x="0"
              y="3.5"
              textAnchor="middle"
              fontSize="10"
              fontWeight="700"
              fill="#32302E"
            >
              {lastCity.city.length > 13
                ? `${lastCity.city.slice(0, 12)}…`
                : lastCity.city}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}

export default MiniRouteMap;
