'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Clock, HelpCircle, ShieldCheck, Sparkles } from 'lucide-react';
import {
  DEFAULT_LINK_SKIN_ID,
  MATERIAL_METADATA,
  getCosmeticById,
} from '@/config/gameConfig';
import { useI18n } from '@/i18n';
import type { MaterialType } from '@/types/game';

export interface LinkMaterialArtworkProps {
  material: MaterialType;
  skinId?: string | null;
  hasBoomerang?: boolean;
  bonusHours?: number;
  isUrgent?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

interface SparkleParticleSpec {
  id: string;
  top: string;
  left: string;
  sizePx: number;
  delay: number;
  duration: number;
  color: string;
  star?: boolean;
}

const BASE_PARTICLES: SparkleParticleSpec[] = [
  { id: 'p1', top: '14%', left: '18%', sizePx: 7, delay: 0, duration: 2.6, color: '#FFD166' },
  { id: 'p2', top: '20%', left: '80%', sizePx: 6, delay: 0.7, duration: 2.9, color: '#FF7E67' },
  { id: 'p3', top: '76%', left: '16%', sizePx: 6, delay: 1.3, duration: 2.4, color: '#68C3A3' },
];

const EXTRA_SPARKLES: SparkleParticleSpec[] = [
  {
    id: 's1',
    top: '10%',
    left: '68%',
    sizePx: 14,
    delay: 0.2,
    duration: 2.1,
    color: '#FFD166',
    star: true,
  },
  {
    id: 's2',
    top: '68%',
    left: '84%',
    sizePx: 13,
    delay: 0.9,
    duration: 2.3,
    color: '#6EC1FF',
    star: true,
  },
  {
    id: 's3',
    top: '44%',
    left: '8%',
    sizePx: 11,
    delay: 0.5,
    duration: 2.5,
    color: '#FFFFFF',
    star: true,
  },
  {
    id: 's4',
    top: '82%',
    left: '70%',
    sizePx: 8,
    delay: 1.4,
    duration: 2.0,
    color: '#FFD166',
  },
];

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', { box: string; img: string; halo: string }> = {
  sm: {
    box: 'w-28 h-28',
    img: 'w-24 h-24',
    halo: 'w-28 h-28',
  },
  md: {
    box: 'w-32 h-32 sm:w-40 sm:h-40 [@media(max-height:700px)]:w-24 [@media(max-height:700px)]:h-24',
    img: 'w-28 h-28 sm:w-36 sm:h-36 [@media(max-height:700px)]:w-20 [@media(max-height:700px)]:h-20',
    halo: 'w-32 h-32 sm:w-40 sm:h-40 [@media(max-height:700px)]:w-24 [@media(max-height:700px)]:h-24',
  },
  lg: {
    box: 'w-52 h-52',
    img: 'w-48 h-48',
    halo: 'w-52 h-52',
  },
};

export function LinkMaterialArtwork({
  material,
  skinId,
  hasBoomerang = false,
  bonusHours = 0,
  isUrgent = false,
  size = 'md',
  className = '',
}: LinkMaterialArtworkProps) {
  const { language, t } = useI18n();
  const [explainOpen, setExplainOpen] = useState(false);
  const meta = MATERIAL_METADATA[material] ?? MATERIAL_METADATA.wood;
  const skinCosmetic = skinId ? getCosmeticById(skinId) : undefined;

  const hasCustomSkin = Boolean(
    skinCosmetic &&
      skinCosmetic.type === 'link_skin' &&
      skinCosmetic.assetUrl &&
      skinCosmetic.id !== DEFAULT_LINK_SKIN_ID,
  );

  const artworkSrc =
    hasCustomSkin && skinCosmetic?.assetUrl ? skinCosmetic.assetUrl : meta.assetUrl;

  const isSparkly =
    material === 'gold' || material === 'diamond' || skinId === DEFAULT_LINK_SKIN_ID;
  const particles = isSparkly ? [...BASE_PARTICLES, ...EXTRA_SPARKLES] : BASE_PARTICLES;

  const dims = SIZE_CLASSES[size];

  const haloBackground = isUrgent
    ? 'radial-gradient(circle, rgba(230,92,79,0.34) 0%, rgba(255,126,103,0.16) 50%, transparent 74%)'
    : `radial-gradient(circle, ${meta.accentHex}38 0%, ${meta.accentHex}14 52%, transparent 74%)`;

  return (
    <div className={`relative flex flex-col items-center select-none ${className}`}>
      <div className={`relative flex items-center justify-center ${dims.box}`}>
        {/* Soft radial pastel / urgent terracotta halo */}
        <motion.div
          aria-hidden="true"
          className={`absolute inset-0 rounded-full pointer-events-none ${dims.halo}`}
          style={{ background: haloBackground }}
          animate={
            isUrgent
              ? { scale: [0.95, 1.07, 0.95], opacity: [0.75, 1, 0.75] }
              : { scale: [0.97, 1.04, 0.97], opacity: [0.7, 0.92, 0.7] }
          }
          transition={{
            duration: isUrgent ? 1.2 : 3.2,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        />

        {/* Urgent subtle ring */}
        {isUrgent && (
          <motion.div
            aria-hidden="true"
            className="absolute inset-2 rounded-full border-2 border-terracotta/45 pointer-events-none"
            animate={{ scale: [0.98, 1.05, 0.98], opacity: [0.45, 0.9, 0.45] }}
            transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
          />
        )}

        {/* Deterministic floating sparkle particles */}
        {particles.map((particle) => (
          <motion.span
            key={particle.id}
            aria-hidden="true"
            className="absolute pointer-events-none"
            style={{ top: particle.top, left: particle.left }}
            animate={{
              y: [0, -6, 0],
              scale: [0.75, 1.2, 0.75],
              opacity: [0.35, 1, 0.35],
              rotate: particle.star ? [0, 22, 0] : 0,
            }}
            transition={{
              duration: particle.duration,
              delay: particle.delay,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          >
            {particle.star ? (
              <svg
                width={particle.sizePx}
                height={particle.sizePx}
                viewBox="0 0 16 16"
                fill="none"
              >
                <path
                  d="M8 0L9.8 6.2L16 8L9.8 9.8L8 16L6.2 9.8L0 8L6.2 6.2L8 0Z"
                  fill={isUrgent ? '#FF7E67' : particle.color}
                />
              </svg>
            ) : (
              <span
                className="block rounded-full shadow-sm"
                style={{
                  width: particle.sizePx,
                  height: particle.sizePx,
                  backgroundColor: isUrgent ? '#E65C4F' : particle.color,
                }}
              />
            )}
          </motion.span>
        ))}

        {/* Floating 3D link sprite */}
        <motion.div
          className={`relative z-10 flex items-center justify-center ${dims.img}`}
          animate={
            isUrgent
              ? { y: [0, -4, 0], rotate: [-2, 2, -2] }
              : { y: [0, -6, 0], rotate: [-1.2, 1.2, -1.2] }
          }
          transition={{
            duration: isUrgent ? 1.4 : 3.4,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        >
          <img
            src={artworkSrc}
            alt={`${t(`materials.${material}`)} Link`}
            draggable={false}
            className="w-full h-full object-contain rounded-full"
            style={{
              maskImage: 'radial-gradient(circle at 50% 50%, #000 66%, transparent 95%)',
              WebkitMaskImage: 'radial-gradient(circle at 50% 50%, #000 66%, transparent 95%)',
            }}
          />
        </motion.div>

        {/* Boomerang shield pill */}
        {hasBoomerang && (
          <div className="absolute -top-1 -left-2 z-20 inline-flex items-center gap-1 rounded-full bg-butter-yellow border border-yellow-lip px-2.5 py-0.5 text-ink shadow-sm">
            <ShieldCheck className="w-3.5 h-3.5 text-ink shrink-0" aria-hidden="true" />
            <span className="font-label text-[11px] leading-4 font-bold">
              {t('tray.boomerangActive')}
            </span>
          </div>
        )}

        {/* Bonus +Xh pill */}
        {bonusHours > 0 && (
          <div className="absolute top-0 -right-2 z-20 inline-flex items-center gap-1 rounded-full bg-yellow-tint border border-butter-yellow border-b-2 border-b-yellow-lip px-2.5 py-0.5 text-ink shadow-sm">
            <Clock className="w-3 h-3 text-light-tertiary shrink-0" aria-hidden="true" />
            <span className="font-mono text-[11px] leading-4 font-bold tabular-nums">
              +{bonusHours}
              {t('common.hours')}
            </span>
          </div>
        )}
      </div>

      {/* Material rarity badge + optional custom skin badge */}
      <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
        <button
          type="button"
          onClick={() => setExplainOpen((prev) => !prev)}
          aria-expanded={explainOpen}
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 border border-border-soft/80 font-label text-label-sm shadow-sm hover:brightness-95 transition-all ${meta.badgeBgClass} ${meta.badgeTextClass}`}
        >
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: meta.accentHex }}
            aria-hidden="true"
          />
          <span>{t(`materials.rarity.${material}`)}</span>
          <HelpCircle className="w-3.5 h-3.5 opacity-75 shrink-0" aria-hidden="true" />
        </button>

        {hasCustomSkin && skinCosmetic && (
          <span className="inline-flex items-center gap-1 rounded-full bg-surface-card border border-border-soft px-2.5 py-1 font-label text-[11px] leading-4 text-ink-muted shadow-sm">
            <Sparkles className="w-3 h-3 text-soft-coral shrink-0" aria-hidden="true" />
            <span>{skinCosmetic.label[language] ?? skinCosmetic.name}</span>
          </span>
        )}
      </div>

      {explainOpen && (
        <p className="mt-1.5 max-w-xs rounded-lg bg-warm-cream border border-border-soft px-2.5 py-1.5 font-body text-[11px] leading-snug text-ink-muted text-center">
          {t(`tray.materialExplain.${material}`)}
        </p>
      )}
    </div>
  );
}
