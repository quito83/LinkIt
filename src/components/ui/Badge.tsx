import type { ReactNode } from 'react';

export type BadgeVariant =
  | 'coral'
  | 'mint'
  | 'yellow'
  | 'terracotta'
  | 'subtle'
  | 'ocean';

export interface BadgeProps {
  children: ReactNode;
  variant?: BadgeVariant;
  className?: string;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  coral: 'bg-coral-tint text-terracotta-ink border border-soft-coral/40',
  mint: 'bg-mint-pastel text-light-secondary border border-mint-green/45',
  yellow: 'bg-yellow-tint text-light-tertiary border border-butter-yellow',
  terracotta: 'bg-terracotta-tint text-terracotta-ink border border-terracotta/50',
  subtle: 'bg-surface-subtle text-ink-muted border border-border-soft',
  ocean: 'bg-ocean-blue/65 text-ink border border-ocean-blue',
};

export function Badge({
  children,
  variant = 'subtle',
  className = '',
}: BadgeProps) {
  return (
    <span
      className={[
        'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-label text-label-sm leading-tight whitespace-nowrap',
        VARIANT_CLASSES[variant],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </span>
  );
}

export default Badge;
