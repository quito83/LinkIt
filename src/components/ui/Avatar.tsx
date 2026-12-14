'use client';

import { useEffect, useMemo, useState } from 'react';

export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

export interface AvatarProps {
  src?: string | null;
  alt: string;
  size?: AvatarSize;
  online?: boolean;
  ringColor?: string;
  className?: string;
}

const FALLBACK_AVATARS = [
  '/assets/avatars/alex.png',
  '/assets/avatars/sofia.png',
  '/assets/avatars/mateo.png',
  '/assets/avatars/hana.png',
  '/assets/avatars/lucas.png',
  '/assets/avatars/nina.png',
  '/assets/avatars/omar.png',
  '/assets/avatars/kenji.png',
  '/assets/avatars/clara.png',
  '/assets/avatars/liam.png',
];

const SIZE_CLASSES: Record<AvatarSize, string> = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-8 h-8 text-label-sm',
  md: 'w-10 h-10 text-label-lg',
  lg: 'w-14 h-14 text-title-lg',
  xl: 'w-20 h-20 text-headline-md',
};

const DOT_SIZE_CLASSES: Record<AvatarSize, string> = {
  xs: 'w-2 h-2 border',
  sm: 'w-2.5 h-2.5 border-2',
  md: 'w-3 h-3 border-2',
  lg: 'w-3.5 h-3.5 border-2',
  xl: 'w-4 h-4 border-2',
};

function pickFallbackAsset(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return FALLBACK_AVATARS[hash % FALLBACK_AVATARS.length];
}

function getInitials(alt: string): string {
  const clean = alt.replace(/^@/, '').trim();
  if (!clean) return '?';
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

export function Avatar({
  src,
  alt,
  size = 'md',
  online,
  ringColor,
  className = '',
}: AvatarProps) {
  const [imgError, setImgError] = useState(false);

  const resolvedSrc = useMemo(() => {
    const trimmed = src?.trim();
    if (trimmed) return trimmed;
    return pickFallbackAsset(alt || 'linkit');
  }, [alt, src]);

  useEffect(() => {
    setImgError(false);
  }, [resolvedSrc]);

  const isCssColor = Boolean(
    ringColor && (ringColor.startsWith('#') || ringColor.startsWith('rgb') || ringColor.startsWith('hsl')),
  );

  const ringClass = ringColor && !isCssColor ? ringColor : 'border-surface-card';

  return (
    <span
      className={[
        'relative inline-flex shrink-0 items-center justify-center rounded-full',
        SIZE_CLASSES[size],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <span
        style={isCssColor ? { borderColor: ringColor } : undefined}
        className={[
          'w-full h-full rounded-full overflow-hidden border-2 bg-coral-tint shadow-avatar flex items-center justify-center',
          ringClass,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {!imgError ? (
          <img
            src={resolvedSrc}
            alt={alt}
            onError={() => setImgError(true)}
            className="w-full h-full object-cover select-none"
            draggable={false}
          />
        ) : (
          <span
            aria-label={alt}
            className="w-full h-full flex items-center justify-center bg-coral-tint text-ink font-title select-none"
          >
            {getInitials(alt)}
          </span>
        )}
      </span>

      {online === true && (
        <span
          role="status"
          aria-label="Online"
          className={[
            'absolute -top-0.5 -right-0.5 rounded-full bg-mint-green border-surface-card shadow-sm',
            DOT_SIZE_CLASSES[size],
          ].join(' ')}
        />
      )}
    </span>
  );
}

export default Avatar;
