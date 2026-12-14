'use client';

import { geoGraticule10, geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import worldAtlas from 'world-atlas/countries-110m.json';
import { MATERIAL_METADATA } from '@/config/gameConfig';
import {
  getCountryFeatureKey,
  resolveHighlightedCountryFeatureIds,
} from '@/lib/countryIso';
import { formatCityLabel, formatDistanceKm } from '@/lib/geo';
import type { GameLink, Language, LinkPass } from '@/types/game';

const CARD_W = 1200;
const CARD_H = 900;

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

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function fillRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fillStyle: string,
  strokeStyle?: string,
  lineWidth = 2,
) {
  drawRoundedRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = fillStyle;
  ctx.fill();
  if (strokeStyle) {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

export interface ShareCardImageParams {
  link: GameLink;
  language: Language;
  canonicalUrl: string;
  formattedTime: string;
  isAlive: boolean;
  isUrgent: boolean;
  materialLabel: string;
}

export interface GeneratedShareCard {
  blob: Blob;
  dataUrl: string;
  file: File;
}

export async function generateShareCardImage({
  link,
  language,
  canonicalUrl,
  formattedTime,
  isAlive,
  isUrgent,
  materialLabel,
}: ShareCardImageParams): Promise<GeneratedShareCard | null> {
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const matMeta = MATERIAL_METADATA[link.material] ?? MATERIAL_METADATA.wood;
  const isEs = language === 'es';

  // Background Warm Cream
  ctx.fillStyle = '#FDF8F5';
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // Outer card frame
  fillRoundedRect(
    ctx,
    24,
    24,
    CARD_W - 48,
    CARD_H - 48,
    36,
    '#FFFFFF',
    '#E6E2DF',
    3,
  );

  // Header row
  const padX = 64;
  fillRoundedRect(ctx, padX, 56, 138, 48, 24, '#FF7E67', '#E66B56', 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('LinkIt', padX + 69, 81);

  // #ShortCode pill
  fillRoundedRect(ctx, padX + 154, 56, 186, 48, 24, '#F5F0EC', '#E6E2DF', 2);
  ctx.fillStyle = '#32302E';
  ctx.font = 'bold 22px monospace';
  ctx.fillText(`#${link.shortCode}`, padX + 154 + 93, 81);

  // Material pill
  fillRoundedRect(
    ctx,
    padX + 356,
    56,
    180,
    48,
    24,
    '#FFF9EB',
    '#E6E2DF',
    2,
  );
  ctx.beginPath();
  ctx.arc(padX + 380, 80, 7, 0, Math.PI * 2);
  ctx.fillStyle = matMeta.accentHex || '#FF7E67';
  ctx.fill();
  ctx.fillStyle = '#32302E';
  ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(materialLabel, padX + 398, 81);

  // Status pill on right
  const statusBg = !isAlive || isUrgent ? '#FCEAE8' : '#E3F5EE';
  const statusBorder = !isAlive || isUrgent ? '#E65C4F' : '#68C3A3';
  const statusTextColor = !isAlive || isUrgent ? '#A32D22' : '#1E6F56';
  const statusText = !isAlive
    ? isEs
      ? 'APAGADA'
      : 'EXPIRED'
    : isUrgent
      ? `${isEs ? 'URGENTE' : 'URGENT'} • ${formattedTime}`
      : `${isEs ? 'ACTIVA' : 'ACTIVE'} • ${formattedTime}`;
  const statusW = 280;
  fillRoundedRect(
    ctx,
    CARD_W - padX - statusW,
    56,
    statusW,
    48,
    24,
    statusBg,
    statusBorder,
    2.5,
  );
  ctx.fillStyle = statusTextColor;
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(statusText, CARD_W - padX - statusW / 2, 81);

  // Map Canvas Panel
  const mapX = padX;
  const mapY = 128;
  const mapW = CARD_W - padX * 2;
  const mapH = 446;

  ctx.save();
  drawRoundedRectPath(ctx, mapX, mapY, mapW, mapH, 28);
  ctx.fillStyle = '#BCE0FD';
  ctx.fill();
  ctx.clip();

  // Compute projection for map box
  const validPasses: LinkPass[] = [...(link.passes ?? [])]
    .filter((p) => isValidCoord(p.lat, p.lng))
    .sort((a, b) => Date.parse(a.passedAt) - Date.parse(b.passedAt));

  const projection = geoNaturalEarth1();
  if (validPasses.length >= 2) {
    const lngs = validPasses.map((p) => p.lng);
    const lats = validPasses.map((p) => p.lat);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const lngSpan = maxLng - minLng;
    const latSpan = maxLat - minLat;

    if (lngSpan > 150) {
      projection.fitExtent(
        [
          [mapX + 20, mapY + 18],
          [mapX + mapW - 20, mapY + mapH - 34],
        ],
        countriesGeoJson,
      );
    } else {
      const padLng = Math.max(26, lngSpan * 0.45);
      const padLat = Math.max(16, latSpan * 0.45);
      projection.fitExtent(
        [
          [mapX + 42, mapY + 28],
          [mapX + mapW - 42, mapY + mapH - 52],
        ],
        {
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'MultiPoint',
            coordinates: [
              [Math.max(-178, minLng - padLng), Math.max(-75, minLat - padLat)],
              [Math.min(178, maxLng + padLng), Math.min(82, maxLat + padLat)],
              ...validPasses.map((p): [number, number] => [p.lng, p.lat]),
            ],
          },
        },
      );
    }
  } else {
    projection.fitExtent(
      [
        [mapX + 20, mapY + 18],
        [mapX + mapW - 20, mapY + mapH - 34],
      ],
      countriesGeoJson,
    );
  }

  const pathGen = geoPath(projection);

  // Graticules
  const grat = pathGen(geoGraticule10());
  if (grat && typeof Path2D !== 'undefined') {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([6, 8]);
    ctx.stroke(new Path2D(grat));
    ctx.setLineDash([]);
  }

  // Countries: uniform base (#EFE7D8) + visited countries lit in pastel mint (#8FD3A5)
  const highlightedIds = resolveHighlightedCountryFeatureIds(filteredFeatures, [link]);

  for (let idx = 0; idx < filteredFeatures.length; idx += 1) {
    const feat = filteredFeatures[idx];
    const d = pathGen(feat);
    if (!d || typeof Path2D === 'undefined') continue;
    const key = getCountryFeatureKey(feat, idx);
    const isHighlighted = highlightedIds.has(key);
    const p2d = new Path2D(d);
    ctx.fillStyle = isHighlighted ? '#8FD3A5' : '#EFE7D8';
    ctx.fill(p2d);
    ctx.strokeStyle = isHighlighted ? '#5FB27E' : '#DDD0BC';
    ctx.lineWidth = isHighlighted ? 1.4 : 0.9;
    ctx.stroke(p2d);
  }

  // Geodesic Route Arcs
  for (let i = 0; i < validPasses.length - 1; i += 1) {
    const from = validPasses[i];
    const to = validPasses[i + 1];
    if (from.lat === to.lat && from.lng === to.lng) continue;
    const d = pathGen({
      type: 'LineString',
      coordinates: [
        [from.lng, from.lat],
        [to.lng, to.lat],
      ],
    });
    if (!d || typeof Path2D === 'undefined') continue;
    const arcPath = new Path2D(d);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.setLineDash([]);
    ctx.stroke(arcPath);

    ctx.strokeStyle = '#FF7E67';
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 8]);
    ctx.stroke(arcPath);
    ctx.setLineDash([]);
  }

  // Hop Pins
  for (let i = 0; i < validPasses.length; i += 1) {
    const pass = validPasses[i];
    const pt = projection([pass.lng, pass.lat]);
    if (!pt) continue;
    const [px, py] = pt;
    const isOrigin = i === 0;
    const isLast = i === validPasses.length - 1;

    if (isLast) {
      ctx.beginPath();
      ctx.arc(px, py, 22, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 209, 102, 0.35)';
      ctx.fill();
    }

    ctx.beginPath();
    ctx.arc(px, py, isLast ? 11 : isOrigin ? 9 : 7, 0, Math.PI * 2);
    ctx.fillStyle = isLast ? '#FFD166' : isOrigin ? '#FF7E67' : '#248669';
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3.5;
    ctx.stroke();
  }

  // Bottom City Trail Banner inside Map
  const trailCities: string[] = [];
  for (const p of validPasses) {
    const label = formatCityLabel(p.city, language);
    if (trailCities[trailCities.length - 1] !== label) {
      trailCities.push(label);
    }
  }
  if (trailCities.length > 0) {
    const compactTrail =
      trailCities.length > 4
        ? `${trailCities[0]} → … → ${trailCities.slice(-2).join(' → ')}`
        : trailCities.join(' → ');
    const pillW = Math.min(mapW - 40, Math.max(240, compactTrail.length * 11 + 44));
    const pillX = mapX + (mapW - pillW) / 2;
    const pillY = mapY + mapH - 46;
    fillRoundedRect(
      ctx,
      pillX,
      pillY,
      pillW,
      34,
      17,
      'rgba(255, 255, 255, 0.94)',
      '#E6E2DF',
      1.5,
    );
    ctx.fillStyle = '#32302E';
    ctx.font = 'bold 17px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(compactTrail, mapX + mapW / 2, pillY + 17);
  }

  ctx.restore();

  // Map border
  drawRoundedRectPath(ctx, mapX, mapY, mapW, mapH, 28);
  ctx.strokeStyle = '#9BC5E6';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Wordle-style Hop Blocks Row
  const blocksY = 594;
  const maxBlocks = 10;
  const blockCount = Math.min(Math.max(1, link.uniqueHoldersCount), maxBlocks);
  const extraHops = Math.max(0, link.uniqueHoldersCount - maxBlocks);
  const blockSize = 42;
  const blockGap = 10;
  const extraWidth = extraHops > 0 ? 64 : 0;
  const totalBlocksW =
    blockCount * blockSize + (blockCount - 1) * blockGap + (extraHops > 0 ? blockGap + extraWidth : 0);
  let bx = (CARD_W - totalBlocksW) / 2;

  for (let i = 0; i < blockCount; i += 1) {
    const isLatest = i === blockCount - 1;
    const bg = isLatest
      ? isUrgent || !isAlive
        ? '#E65C4F'
        : '#FF7E67'
      : i % 2 === 0
        ? '#68C3A3'
        : '#FFD166';
    const border = isLatest
      ? '#C44536'
      : i % 2 === 0
        ? '#459B7D'
        : '#CFA53F';
    fillRoundedRect(ctx, bx, blocksY, blockSize, blockSize, 10, bg, border, 2.5);
    ctx.fillStyle = isLatest ? '#FFFFFF' : '#32302E';
    ctx.font = 'bold 17px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isLatest ? '★' : String(i + 1), bx + blockSize / 2, blocksY + blockSize / 2);
    bx += blockSize + blockGap;
  }

  if (extraHops > 0) {
    fillRoundedRect(ctx, bx, blocksY, extraWidth, blockSize, 10, '#F5F0EC', '#E6E2DF', 2);
    ctx.fillStyle = '#6B6661';
    ctx.font = 'bold 17px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`+${extraHops}`, bx + extraWidth / 2, blocksY + blockSize / 2);
  }

  // 4 Telemetry Cards Row
  const statsY = 656;
  const statsGap = 18;
  const statW = (CARD_W - padX * 2 - statsGap * 3) / 4;
  const statH = 110;
  const stats = [
    {
      label: isEs ? 'Distancia' : 'Distance',
      value: formatDistanceKm(link.totalDistanceKm),
      bg: '#FFF9EB',
      border: '#FFD166',
    },
    {
      label: link.uniqueHoldersCount === 1 ? (isEs ? 'Persona' : 'Person') : isEs ? 'Personas' : 'People',
      value: String(link.uniqueHoldersCount),
      bg: '#FFEDE9',
      border: '#FFA892',
    },
    {
      label: link.uniqueCountriesCount === 1 ? (isEs ? 'País' : 'Country') : isEs ? 'Países' : 'Countries',
      value: String(link.uniqueCountriesCount),
      bg: '#E3F5EE',
      border: '#68C3A3',
    },
    {
      label: isAlive ? (isEs ? 'Restante' : 'Remaining') : isEs ? 'Estado' : 'Status',
      value: isAlive ? formattedTime : isEs ? 'Apagada' : 'Expired',
      bg: isUrgent || !isAlive ? '#FCEAE8' : '#F5F0EC',
      border: isUrgent || !isAlive ? '#E65C4F' : '#E6E2DF',
    },
  ];

  stats.forEach((item, idx) => {
    const sx = padX + idx * (statW + statsGap);
    fillRoundedRect(ctx, sx, statsY, statW, statH, 20, item.bg, item.border, 2.5);
    ctx.fillStyle = '#32302E';
    ctx.font = 'bold 30px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.value, sx + statW / 2, statsY + 44);
    ctx.fillStyle = '#6B6661';
    ctx.font = '600 18px system-ui, -apple-system, sans-serif';
    ctx.fillText(item.label, sx + statW / 2, statsY + 82);
  });

  // Footer
  const footerY = 816;
  ctx.fillStyle = '#6B6661';
  ctx.font = '600 20px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(canonicalUrl.replace(/^https?:\/\//, ''), padX, footerY);

  ctx.fillStyle = '#FF7E67';
  ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(
    isEs ? '¡Pasá el eslabón antes de que se apague!' : 'Pass the link before it dies!',
    CARD_W - padX,
    footerY,
  );

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((b) => resolve(b), 'image/png');
  });
  if (!blob) return null;

  const dataUrl = canvas.toDataURL('image/png');
  const file = new File([blob], `linkit-${link.shortCode.toLowerCase()}.png`, {
    type: 'image/png',
  });

  return { blob, dataUrl, file };
}
