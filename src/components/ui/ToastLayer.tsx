'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Flame, Sparkles, X } from 'lucide-react';
import { useGame, type GameToast } from '@/context/GameContext';

const TOAST_STYLES: Record<
  GameToast['type'],
  { container: string; iconWrap: string }
> = {
  success: {
    container: 'bg-surface-card border-2 border-mint-green border-b-4 border-b-mint-lip',
    iconWrap: 'bg-mint-pastel text-light-secondary',
  },
  error: {
    container: 'bg-terracotta-tint border-2 border-terracotta border-b-4 border-b-terracotta-ink',
    iconWrap: 'bg-surface-card text-terracotta-ink',
  },
  warning: {
    container: 'bg-yellow-tint border-2 border-butter-yellow border-b-4 border-b-yellow-lip',
    iconWrap: 'bg-surface-card text-light-tertiary',
  },
  info: {
    container: 'bg-surface-card border-2 border-ocean-blue border-b-4 border-b-border-soft',
    iconWrap: 'bg-ocean-blue/50 text-ink',
  },
};

function ToastIcon({ type }: { type: GameToast['type'] }) {
  switch (type) {
    case 'success':
      return <CheckCircle2 className="w-4 h-4" aria-hidden="true" />;
    case 'error':
      return <AlertTriangle className="w-4 h-4" aria-hidden="true" />;
    case 'warning':
      return <Flame className="w-4 h-4" aria-hidden="true" />;
    default:
      return <Sparkles className="w-4 h-4" aria-hidden="true" />;
  }
}

export function ToastLayer() {
  const { toasts, dismissToast } = useGame();

  return (
    <div
      aria-live="polite"
      className="fixed top-[74px] pt-safe left-1/2 -translate-x-1/2 z-[60] w-full max-w-sm px-4 pointer-events-none flex flex-col gap-2"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const style = TOAST_STYLES[toast.type];
          return (
            <motion.div
              key={toast.id}
              role="status"
              initial={{ opacity: 0, y: -14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.95 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className={[
                'pointer-events-auto rounded-xl px-3.5 py-2.5 shadow-card flex items-start gap-2.5',
                style.container,
              ].join(' ')}
            >
              <span
                className={[
                  'mt-0.5 w-7 h-7 rounded-full shrink-0 flex items-center justify-center',
                  style.iconWrap,
                ].join(' ')}
              >
                <ToastIcon type={toast.type} />
              </span>

              <div className="flex-1 min-w-0">
                <p className="font-title text-title-sm text-ink leading-snug">
                  {toast.title}
                </p>
                {toast.message && (
                  <p className="font-body text-label-sm text-ink-muted mt-0.5 break-words">
                    {toast.message}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="p-1 rounded-full text-ink-muted hover:text-ink hover:bg-surface-subtle transition-colors shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

export default ToastLayer;
