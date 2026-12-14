'use client';

import { forwardRef, type ButtonHTMLAttributes, type MouseEvent, type ReactNode } from 'react';
import { playTap } from '@/lib/audio';
import { hapticImpact } from '@/lib/native';

export type TactileButtonVariant =
  | 'coral'
  | 'mint'
  | 'yellow'
  | 'cream'
  | 'terracotta'
  | 'subtle';

export type TactileButtonSize = 'sm' | 'md' | 'lg';

export interface TactileButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: TactileButtonVariant;
  size?: TactileButtonSize;
  fullWidth?: boolean;
  sound?: boolean;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<TactileButtonVariant, string> = {
  coral:
    'bg-soft-coral text-ink border-b-4 border-coral-lip shadow-[0_8px_20px_rgba(255,126,103,0.28)] hover:brightness-[1.03]',
  mint:
    'bg-mint-green text-ink border-b-4 border-mint-lip shadow-[0_8px_20px_rgba(104,195,163,0.25)] hover:brightness-[1.03]',
  yellow:
    'bg-butter-yellow text-ink border-b-4 border-yellow-lip shadow-[0_8px_20px_rgba(255,209,102,0.28)] hover:brightness-[1.03]',
  cream:
    'bg-surface-card text-ink border border-border-soft border-b-4 border-b-border-soft shadow-sm hover:bg-warm-cream',
  terracotta:
    'bg-terracotta text-white border-b-4 border-terracotta-ink shadow-[0_8px_20px_rgba(230,92,79,0.28)] hover:brightness-105',
  subtle:
    'bg-surface-subtle text-ink border-b-4 border-border-soft hover:bg-warm-sand/60',
};

const SIZE_CLASSES: Record<TactileButtonSize, string> = {
  sm: 'px-3.5 py-2 text-label-sm gap-1.5 min-h-[36px]',
  md: 'px-5 py-3 text-title-sm gap-2 min-h-[46px]',
  lg: 'px-6 py-4 text-title-lg gap-2.5 min-h-[56px]',
};

export const TactileButton = forwardRef<HTMLButtonElement, TactileButtonProps>(
  function TactileButton(
    {
      variant = 'coral',
      size = 'md',
      fullWidth = false,
      sound = true,
      disabled = false,
      type = 'button',
      className = '',
      onClick,
      children,
      ...rest
    },
    ref,
  ) {
    const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
      if (disabled) return;
      if (sound !== false) {
        playTap();
        void hapticImpact('light');
      }
      onClick?.(event);
    };

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled}
        onClick={handleClick}
        className={[
          'inline-flex items-center justify-center font-title rounded-xl select-none',
          'active:translate-y-0.5 active:border-b-2 transition-all duration-button-press ease-button-press',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-warm-cream',
          'disabled:opacity-50 disabled:pointer-events-none disabled:cursor-not-allowed',
          VARIANT_CLASSES[variant],
          SIZE_CLASSES[size],
          fullWidth ? 'w-full' : '',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
        {...rest}
      >
        {children}
      </button>
    );
  },
);

export default TactileButton;
