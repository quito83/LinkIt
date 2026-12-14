import { ImageResponse } from 'next/og';
import type { NextRequest } from 'next/server';
import { MATERIAL_METADATA } from '@/config/gameConfig';
import { normalizeShortCode } from '@/lib/data/seedData';
import { formatDistanceKm } from '@/lib/geo';
import { formatRemainingCompact, isLinkUrgent } from '@/lib/og';
import { getServerChainDetail } from '@/lib/serverData';
import type { LinkPass } from '@/types/game';

export const runtime = 'nodejs';

const OG_WIDTH = 1200;
const OG_HEIGHT = 630;

function projectPoint(lat: number, lng: number, width: number, height: number) {
  const clampedLat = Math.max(-75, Math.min(80, lat));
  const clampedLng = Math.max(-180, Math.min(180, lng));
  const x = ((clampedLng + 180) / 360) * width;
  const y = ((90 - clampedLat) / 180) * height;
  return { x, y };
}

function buildRouteArcs(passes: LinkPass[], mapWidth: number, mapHeight: number) {
  const valid = passes.filter(
    (p) => Number.isFinite(p.lat) && Number.isFinite(p.lng) && (p.lat !== 0 || p.lng !== 0),
  );
  const points = valid.map((p, index) => ({
    ...projectPoint(p.lat, p.lng, mapWidth, mapHeight),
    city: p.city,
    countryCode: p.countryCode,
    index,
  }));

  const arcs: Array<{ d: string; color: string; key: string }> = [];
  for (let i = 1; i < points.length; i += 1) {
    const prev = points[i - 1];
    const curr = points[i];
    const mx = (prev.x + curr.x) / 2;
    const dx = Math.abs(curr.x - prev.x);
    const dy = Math.abs(curr.y - prev.y);
    const lift = Math.min(64, Math.max(18, dx * 0.22 + dy * 0.12));
    const my = Math.max(12, Math.min(prev.y, curr.y) - lift);
    const color = i % 2 === 1 ? '#FF7E67' : '#68C3A3';
    arcs.push({
      d: `M ${prev.x.toFixed(1)} ${prev.y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`,
      color,
      key: `arc-${i}`,
    });
  }

  return { points, arcs };
}

function LinkEmblemSvg({ accentColor, size = 48 }: { accentColor: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
      <rect x="4" y="4" width="56" height="56" rx="18" fill="#FFFFFF" stroke="#E6E2DF" strokeWidth="3" />
      <rect
        x="14"
        y="22"
        width="24"
        height="16"
        rx="8"
        transform="rotate(-24 26 30)"
        stroke="#FF7E67"
        strokeWidth="6"
      />
      <rect
        x="26"
        y="26"
        width="24"
        height="16"
        rx="8"
        transform="rotate(-24 38 34)"
        stroke={accentColor}
        strokeWidth="6"
      />
      <circle cx="48" cy="17" r="4" fill="#FFD166" />
    </svg>
  );
}

function PastelMiniMapSvg({ passes, accentColor }: { passes: LinkPass[]; accentColor: string }) {
  const mapWidth = 456;
  const mapHeight = 252;
  const { points, arcs } = buildRouteArcs(passes, mapWidth, mapHeight);

  const useFallback = points.length === 0;
  const fallbackArcs = useFallback
    ? [
        { d: 'M 155 186 Q 190 95 225 74', color: '#FF7E67', key: 'fb-1' },
        { d: 'M 225 74 Q 320 26 408 82', color: '#68C3A3', key: 'fb-2' },
      ]
    : arcs;

  const fallbackPoints = useFallback
    ? [
        { x: 155, y: 186, city: 'Buenos Aires', countryCode: 'AR', index: 0 },
        { x: 225, y: 74, city: 'Madrid', countryCode: 'ES', index: 1 },
        { x: 408, y: 82, city: 'Tokyo', countryCode: 'JP', index: 2 },
      ]
    : points;

  return (
    <svg width={mapWidth} height={mapHeight} viewBox={`0 0 ${mapWidth} ${mapHeight}`} fill="none">
      {/* Pastel Ocean */}
      <rect width={mapWidth} height={mapHeight} rx="22" fill="#BCE0FD" />

      {/* Subtle Equator & Tropics gridlines */}
      <line x1="0" y1="126" x2={mapWidth} y2="126" stroke="#A6D2F8" strokeWidth="1.5" strokeDasharray="6 6" />
      <line x1="228" y1="0" x2="228" y2={mapHeight} stroke="#A6D2F8" strokeWidth="1.5" strokeDasharray="6 6" />

      {/* Stylized Pastel Continents aligned to equirectangular coords */}
      {/* North America */}
      <path
        d="M28,44 C56,28 118,26 148,46 C164,58 152,82 132,96 C116,108 94,114 78,104 C64,96 42,84 28,66 C20,56 20,48 28,44 Z"
        fill="#D4E4BC"
        stroke="#C5D8AB"
        strokeWidth="2"
      />
      {/* South America */}
      <path
        d="M132,122 C154,116 184,132 186,158 C188,184 166,216 150,214 C138,212 126,174 124,148 C122,134 126,124 132,122 Z"
        fill="#F3E5D0"
        stroke="#E4D2B9"
        strokeWidth="2"
      />
      {/* Europe */}
      <path
        d="M214,42 C232,28 268,28 280,46 C288,58 274,78 250,80 C230,82 210,72 210,56 C210,48 210,44 214,42 Z"
        fill="#D4E4BC"
        stroke="#C5D8AB"
        strokeWidth="2"
      />
      {/* Africa */}
      <path
        d="M214,88 C236,80 278,86 286,112 C294,136 276,178 256,184 C238,188 220,152 212,126 C206,108 206,92 214,88 Z"
        fill="#F3E5D0"
        stroke="#E4D2B9"
        strokeWidth="2"
      />
      {/* Asia */}
      <path
        d="M284,36 C332,20 398,30 420,60 C432,78 416,116 382,120 C350,124 310,104 290,82 C276,66 274,40 284,36 Z"
        fill="#D4E4BC"
        stroke="#C5D8AB"
        strokeWidth="2"
      />
      {/* Japan Island */}
      <path
        d="M402,72 C412,68 418,76 414,88 C410,98 400,96 400,84 C400,78 400,74 402,72 Z"
        fill="#F3E5D0"
        stroke="#E4D2B9"
        strokeWidth="1.5"
      />
      {/* Australia */}
      <path
        d="M372,158 C392,148 422,154 426,174 C428,190 408,200 388,196 C370,192 364,168 372,158 Z"
        fill="#F3E5D0"
        stroke="#E4D2B9"
        strokeWidth="2"
      />

      {/* Route Arcs */}
      {fallbackArcs.map((arc) => (
        <path
          key={arc.key}
          d={arc.d}
          stroke={arc.color}
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeDasharray="9 8"
          fill="none"
        />
      ))}

      {/* Hop Pins */}
      {fallbackPoints.map((pt, idx) => {
        const isOrigin = idx === 0;
        const isCurrent = idx === fallbackPoints.length - 1;
        const fill = isCurrent ? '#FFD166' : isOrigin ? '#FF7E67' : '#68C3A3';
        const r = isCurrent ? 10 : 7;
        return (
          <g key={`pin-${pt.index}`}>
            {isCurrent && fallbackPoints.length === 1 ? (
              <circle
                cx={pt.x}
                cy={pt.y}
                r="28"
                fill={accentColor}
                fillOpacity="0.2"
                stroke={accentColor}
                strokeWidth="2"
                strokeDasharray="4 4"
              />
            ) : null}
            {isCurrent ? (
              <circle cx={pt.x} cy={pt.y} r="17" fill={accentColor} fillOpacity="0.32" />
            ) : null}
            <circle cx={pt.x} cy={pt.y} r={r} fill={fill} stroke="#FFFFFF" strokeWidth="3.5" />
          </g>
        );
      })}
    </svg>
  );
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const rawCode = searchParams.get('code')?.trim() || '';
  const modeParam = searchParams.get('mode')?.trim().toLowerCase();
  const isClaimMode = modeParam === 'claim';

  const cleanCode = rawCode ? normalizeShortCode(rawCode) : '';
  const detail = cleanCode ? await getServerChainDetail(cleanCode) : null;

  const nowMs = Date.now();
  const link = detail?.link ?? null;
  const materialMeta = link ? MATERIAL_METADATA[link.material] : MATERIAL_METADATA.diamond;
  const accentColor = materialMeta.accentHex || '#6EC1FF';

  const timeLeft = link ? formatRemainingCompact(link.expiresAt, link.status, nowMs) : '';
  const isExpired = link ? link.status === 'dead' || timeLeft === 'Expired' : false;
  const urgent = link ? isLinkUrgent(link, nowMs) : false;

  const statusPillBg = isExpired || urgent ? '#FCEAE8' : isClaimMode ? '#FFEDE9' : '#E3F5EE';
  const statusPillBorder = isExpired || urgent ? '#E65C4F' : isClaimMode ? '#FF7E67' : '#68C3A3';
  const statusPillText = isExpired || urgent ? '#A32D22' : '#32302E';

  const statusLabel = !link
    ? 'GLOBAL HOT POTATO'
    : isExpired
      ? 'CHAIN EXPIRED'
      : isClaimMode
        ? urgent
          ? `HURRY • ${timeLeft} LEFT`
          : `CATCH NOW • ${timeLeft} LEFT`
        : urgent
          ? `URGENT • ${timeLeft} LEFT`
          : `ACTIVE • ${timeLeft} LEFT`;

  const headline = !link
    ? 'Pass the link before it dies!'
    : isClaimMode
      ? isExpired
        ? `Link #${link.shortCode} Burned Out`
        : `Catch #${link.shortCode}!`
      : `Chain #${link.shortCode}`;

  const holderName = detail?.currentHolder?.username || link?.currentHolderUsername;
  const holderCity = detail?.currentHolder?.city || link?.currentHolderCity;
  const holderCountryCode = detail?.currentHolder?.countryCode || link?.currentHolderCountryCode;
  const locationText =
    holderCity && holderCity !== 'Unknown'
      ? holderCountryCode && holderCountryCode !== 'XX'
        ? `${holderCity}, ${holderCountryCode}`
        : holderCity
      : 'Global Map';

  const subheadline = !link
    ? 'Keep glowing Links hopping across cities & countries worldwide.'
    : isClaimMode
      ? isExpired
        ? `Traveled ${formatDistanceKm(link.totalDistanceKm)} across ${link.uniqueCountriesCount} countries.`
        : holderName
          ? `Passed by @${holderName} from ${locationText}`
          : `Currently glowing in ${locationText}`
      : holderName
        ? `Held by @${holderName} in ${locationText}`
        : `Currently in ${locationText}`;

  const stat1Value = link ? String(link.uniqueHoldersCount) : '10+';
  const stat1Label = link?.uniqueHoldersCount === 1 ? 'Person' : 'People';
  const stat2Value = link ? String(link.uniqueCountriesCount) : 'Global';
  const stat2Label = link?.uniqueCountriesCount === 1 ? 'Country' : 'Countries';
  const stat3Value = link
    ? link.totalDistanceKm > 0
      ? formatDistanceKm(link.totalDistanceKm)
      : timeLeft
    : '24/7';
  const stat3Label = link
    ? link.totalDistanceKm > 0
      ? 'Traveled'
      : 'Time Left'
    : 'Live Chains';

  return new ImageResponse(
    (
      <div
        style={{
          width: `${OG_WIDTH}px`,
          height: `${OG_HEIGHT}px`,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#FDF8F5',
          padding: '38px 72px',
          color: '#32302E',
          fontFamily: 'sans-serif',
          position: 'relative',
        }}
      >
        {/* Subtle pastel corner accents kept safely behind main content */}
        <div
          style={{
            position: 'absolute',
            top: '-90px',
            right: '-70px',
            width: '300px',
            height: '300px',
            borderRadius: '9999px',
            backgroundColor: '#FFEDE9',
            display: 'flex',
          }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: '-110px',
            left: '-60px',
            width: '280px',
            height: '280px',
            borderRadius: '9999px',
            backgroundColor: '#E3F5EE',
            display: 'flex',
          }}
        />

        {/* Top Header Row inside 80% safe zone */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
            zIndex: 1,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <LinkEmblemSvg accentColor={accentColor} size={56} />
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: '36px', fontWeight: 700, lineHeight: 1.05, color: '#32302E' }}>
                LinkIt
              </span>
              <span style={{ fontSize: '18px', color: '#605E5C' }}>
                {link ? `${materialMeta.label.en} Link` : 'Global Chain Game'}
              </span>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              backgroundColor: statusPillBg,
              border: `3px solid ${statusPillBorder}`,
              borderRadius: '9999px',
              padding: '10px 22px',
            }}
          >
            <div
              style={{
                width: '12px',
                height: '12px',
                borderRadius: '9999px',
                backgroundColor: statusPillBorder,
                display: 'flex',
              }}
            />
            <span
              style={{
                fontSize: '22px',
                fontWeight: 700,
                color: statusPillText,
                letterSpacing: '0.5px',
              }}
            >
              {statusLabel}
            </span>
          </div>
        </div>

        {/* Center Hero + Pastel Route Map */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '32px',
            width: '100%',
            zIndex: 1,
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              flex: 1,
              gap: '16px',
              paddingRight: '8px',
            }}
          >
            <div
              style={{
                fontSize: '52px',
                fontWeight: 700,
                lineHeight: 1.08,
                color: '#32302E',
              }}
            >
              {headline}
            </div>

            <div
              style={{
                fontSize: '28px',
                lineHeight: 1.3,
                color: '#605E5C',
              }}
            >
              {subheadline}
            </div>

            {link ? (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '14px',
                  marginTop: '6px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    backgroundColor: urgent || isExpired ? '#FCEAE8' : '#FFEFD3',
                    border: `2px solid ${urgent || isExpired ? '#E65C4F' : '#FFD166'}`,
                    borderBottom: `6px solid ${urgent || isExpired ? '#A32D22' : '#CFA53F'}`,
                    borderRadius: '18px',
                    padding: '10px 20px',
                  }}
                >
                  <span
                    style={{
                      fontSize: '32px',
                      fontWeight: 700,
                      color: urgent || isExpired ? '#A32D22' : '#32302E',
                    }}
                  >
                    {isExpired ? '00:00:00' : `${timeLeft} left`}
                  </span>
                </div>

                {link.hasBoomerang ? (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      backgroundColor: '#E3F5EE',
                      border: '2px solid #68C3A3',
                      borderRadius: '16px',
                      padding: '10px 16px',
                      fontSize: '20px',
                      fontWeight: 700,
                      color: '#32302E',
                    }}
                  >
                    Boomerang
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          <div
            style={{
              display: 'flex',
              backgroundColor: '#FFFFFF',
              padding: '10px',
              borderRadius: '26px',
              border: '2px solid #E6E2DF',
              borderBottom: '6px solid #D8D2CD',
            }}
          >
            <PastelMiniMapSvg passes={detail?.passes ?? []} accentColor={accentColor} />
          </div>
        </div>

        {/* Bottom 3 Tactile Stats Cards */}
        <div
          style={{
            display: 'flex',
            alignItems: 'stretch',
            gap: '20px',
            width: '100%',
            zIndex: 1,
          }}
        >
          <div
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: '#FFFFFF',
              border: '2px solid #E6E2DF',
              borderBottom: '6px solid #D8D2CD',
              borderRadius: '22px',
              padding: '14px 20px',
            }}
          >
            <span style={{ fontSize: '38px', fontWeight: 700, color: '#32302E', lineHeight: 1.1 }}>
              {stat1Value}
            </span>
            <span style={{ fontSize: '20px', color: '#605E5C', marginTop: '4px' }}>
              {stat1Label}
            </span>
          </div>

          <div
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: '#FFFFFF',
              border: '2px solid #E6E2DF',
              borderBottom: '6px solid #D8D2CD',
              borderRadius: '22px',
              padding: '14px 20px',
            }}
          >
            <span style={{ fontSize: '38px', fontWeight: 700, color: '#32302E', lineHeight: 1.1 }}>
              {stat2Value}
            </span>
            <span style={{ fontSize: '20px', color: '#605E5C', marginTop: '4px' }}>
              {stat2Label}
            </span>
          </div>

          <div
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: isClaimMode ? '#FF7E67' : '#FFEFD3',
              border: `2px solid ${isClaimMode ? '#E66B56' : '#FFD166'}`,
              borderBottom: `6px solid ${isClaimMode ? '#C5533F' : '#CFA53F'}`,
              borderRadius: '22px',
              padding: '14px 20px',
            }}
          >
            <span style={{ fontSize: '36px', fontWeight: 700, color: '#32302E', lineHeight: 1.1 }}>
              {stat3Value}
            </span>
            <span style={{ fontSize: '20px', color: '#32302E', marginTop: '4px' }}>
              {stat3Label}
            </span>
          </div>
        </div>
      </div>
    ),
    {
      width: OG_WIDTH,
      height: OG_HEIGHT,
      headers: {
        'Cache-Control': 'public, max-age=60, s-maxage=60, stale-while-revalidate=300',
      },
    },
  );
}
